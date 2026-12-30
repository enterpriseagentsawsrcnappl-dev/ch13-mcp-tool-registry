"""Runtime settings, read from environment variables (12-factor)."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="TOOLREG_", extra="ignore")

    database_url: str | None = None           # None: in-memory store (tests, local demo)
    manifest_path: str = "manifests/tool-manifest.json"   # relative to the project root
    manifest_s3_bucket: str | None = None     # when set, the manifest is read from S3 (versioned)
    manifest_s3_key: str | None = None
    manifest_s3_version_id: str | None = None
    log_sink: str = "store"                   # "store" (default) or "cloudwatch" (also emits to CloudWatch Logs)
    cloudwatch_log_group: str = "/agentic/tool-registry"
    cloudwatch_log_stream: str = "gateway"
    aws_region: str = "us-east-1"
    model_provider: str = "offline"           # only "offline" is implemented; see README


@lru_cache
def get_settings() -> Settings:
    return Settings()
