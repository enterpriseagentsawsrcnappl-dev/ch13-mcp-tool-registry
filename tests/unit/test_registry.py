import copy

import pytest

from app.registry import ManifestError, ToolRegistry, parse_manifest
from tests.unit.conftest import MANIFEST_PATH


def copy_manifest(data):
    return copy.deepcopy(data)


def test_shipped_manifest_is_valid(registry):
    assert registry.names() == ["knowledge.search", "tickets.create", "tickets.search"]


def test_manifest_with_unknown_top_level_field_fails_validation(manifest_data):
    data = copy_manifest(manifest_data)
    data["owner_team"] = "platform"
    with pytest.raises(ManifestError) as exc:
        parse_manifest(data)
    assert any("owner_team" in e for e in exc.value.errors)


def test_manifest_with_unknown_tool_field_fails_validation(manifest_data):
    data = copy_manifest(manifest_data)
    data["tools"][0]["trust_level"] = "first_party"
    with pytest.raises(ManifestError) as exc:
        parse_manifest(data)
    assert any("trust_level" in e for e in exc.value.errors)


def test_tool_without_input_schema_is_rejected(manifest_data):
    data = copy_manifest(manifest_data)
    del data["tools"][0]["input_schema"]
    with pytest.raises(ManifestError) as exc:
        parse_manifest(data)
    assert any("input_schema" in e for e in exc.value.errors)


def test_tool_without_output_schema_is_rejected(manifest_data):
    data = copy_manifest(manifest_data)
    del data["tools"][1]["output_schema"]
    with pytest.raises(ManifestError):
        parse_manifest(data)


def test_invalid_json_schema_is_rejected(manifest_data):
    data = copy_manifest(manifest_data)
    data["tools"][0]["input_schema"] = {"type": "object", "properties": {"q": {"type": "not-a-type"}}}
    with pytest.raises(ManifestError) as exc:
        parse_manifest(data)
    assert any("not a valid JSON Schema" in e for e in exc.value.errors)


def test_duplicate_tool_names_are_rejected(manifest_data):
    data = copy_manifest(manifest_data)
    data["tools"].append(copy_manifest(data["tools"][0]))
    with pytest.raises(ManifestError) as exc:
        parse_manifest(data)
    assert any("duplicate" in e for e in exc.value.errors)


def test_stdio_tool_needs_a_command(manifest_data):
    data = copy_manifest(manifest_data)
    data["tools"][0]["transport"] = "stdio"
    with pytest.raises(ManifestError):
        parse_manifest(data)


def test_non_json_manifest_is_rejected():
    with pytest.raises(ManifestError) as exc:
        ToolRegistry.from_text("{not json")
    assert "not valid JSON" in exc.value.errors[0]


def test_manifest_file_is_read_from_disk():
    assert len(ToolRegistry.from_file(MANIFEST_PATH)) == 3
