"""Tool manifest contract and registry (PRD FR1).

The manifest lists each tool with its server, transport, risk, timeouts and both JSON
Schemas. Unknown fields are rejected at every level, and a tool without a valid input or
output schema never becomes discoverable. The manifest is read from a local file, or from
a versioned S3 object when the S3 settings are present.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Literal

from jsonschema import Draft202012Validator
from jsonschema.exceptions import SchemaError
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator

Transport = Literal["in_process", "stdio", "http"]
Risk = Literal["read_only", "internal_write", "external_write", "destructive", "financial"]
TOOL_NAME_PATTERN = r"^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$"


class ManifestError(ValueError):
    """Raised with a list of human-readable problems when a manifest fails validation."""

    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


def _check_schema(value: dict[str, Any], label: str) -> dict[str, Any]:
    if value.get("type") != "object":
        raise ValueError(f"{label} must be a JSON object schema with type 'object'")
    try:
        Draft202012Validator.check_schema(value)
    except SchemaError as exc:
        raise ValueError(f"{label} is not a valid JSON Schema: {exc.message}") from exc
    return value


class ToolSpec(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(pattern=TOOL_NAME_PATTERN, max_length=80)
    version: str = Field(pattern=r"^\d+\.\d+\.\d+$")
    server: str = Field(min_length=1, max_length=80)
    transport: Transport
    risk: Risk
    description: str = Field(min_length=10, max_length=400)
    owner: str = Field(min_length=1, max_length=80)
    required_permissions: list[str]
    timeout_ms: int = Field(ge=100, le=30000)
    max_output_bytes: int = Field(ge=256, le=1_000_000)
    input_schema: dict[str, Any]
    output_schema: dict[str, Any]
    module: str | None = None      # in_process
    function: str | None = None    # in_process
    command: list[str] | None = None  # stdio: argv that starts the MCP server
    url: str | None = None         # http: streamable HTTP endpoint

    @field_validator("input_schema")
    @classmethod
    def _input_schema(cls, v: dict[str, Any]) -> dict[str, Any]:
        return _check_schema(v, "input_schema")

    @field_validator("output_schema")
    @classmethod
    def _output_schema(cls, v: dict[str, Any]) -> dict[str, Any]:
        return _check_schema(v, "output_schema")

    @model_validator(mode="after")
    def _transport_fields(self) -> ToolSpec:
        if self.transport == "in_process" and not (self.module and self.function):
            raise ValueError("in_process tools need module and function")
        if self.transport == "stdio" and not self.command:
            raise ValueError("stdio tools need a non-empty command")
        if self.transport == "http" and not (self.url or "").startswith(("https://", "http://127.0.0.1", "http://localhost")):
            raise ValueError("http tools need an https url (or a localhost url for development)")
        return self


class Manifest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    manifest_version: Literal["1.0"]
    tools: list[ToolSpec]

    @model_validator(mode="after")
    def _unique_names(self) -> Manifest:
        names = [t.name for t in self.tools]
        dupes = sorted({n for n in names if names.count(n) > 1})
        if dupes:
            raise ValueError(f"duplicate tool names: {dupes}")
        return self


def parse_manifest(data: dict[str, Any]) -> Manifest:
    """Validate a decoded manifest. Raises ManifestError listing every problem found."""
    try:
        return Manifest.model_validate(data)
    except ValidationError as exc:
        errors = []
        for err in exc.errors():
            location = ".".join(str(part) for part in err["loc"]) or "manifest"
            errors.append(f"{location}: {err['msg']}")
        raise ManifestError(errors) from exc


class ToolRegistry:
    def __init__(self, manifest: Manifest) -> None:
        self._tools: dict[str, ToolSpec] = {t.name: t for t in manifest.tools}

    @classmethod
    def from_text(cls, text: str) -> ToolRegistry:
        try:
            data = json.loads(text)
        except json.JSONDecodeError as exc:
            raise ManifestError([f"manifest is not valid JSON: {exc.msg}"]) from exc
        if not isinstance(data, dict):
            raise ManifestError(["manifest must be a JSON object"])
        return cls(parse_manifest(data))

    @classmethod
    def from_file(cls, path: str | Path) -> ToolRegistry:
        return cls.from_text(Path(path).read_text(encoding="utf-8"))

    def names(self) -> list[str]:
        return sorted(self._tools)

    def get(self, name: str) -> ToolSpec | None:
        return self._tools.get(name)

    def __len__(self) -> int:
        return len(self._tools)


class S3ManifestSource:
    """Reads a specific version of the manifest object from S3 (versioning is required)."""

    def __init__(self, bucket: str, key: str, version_id: str | None = None,
                 region: str = "us-east-1", client: Any | None = None) -> None:
        self._bucket, self._key, self._version_id = bucket, key, version_id
        if client is None:
            import boto3

            client = boto3.client("s3", region_name=region)
        self._client = client

    def read_text(self) -> str:
        kwargs: dict[str, str] = {"Bucket": self._bucket, "Key": self._key}
        if self._version_id:
            kwargs["VersionId"] = self._version_id
        return self._client.get_object(**kwargs)["Body"].read().decode("utf-8")
