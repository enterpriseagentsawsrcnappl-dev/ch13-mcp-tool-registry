"""Record store and log sinks.

MemoryStore serves tests and the local demo; PostgresStore serves the compose stack. Both
keep records as (kind, id, data). Kinds: allowlist, document, ticket, call.
CloudWatchSink is the AWS adapter for call logs; it is used only when TOOLREG_LOG_SINK=cloudwatch.
"""

from __future__ import annotations

import json
import time
import uuid
from typing import Any, Protocol


class Store(Protocol):
    def put(self, kind: str, record: dict[str, Any]) -> dict[str, Any]: ...
    def get(self, kind: str, record_id: str) -> dict[str, Any] | None: ...
    def list(self, kind: str) -> list[dict[str, Any]]: ...


class MemoryStore:
    def __init__(self) -> None:
        self._data: dict[tuple[str, str], dict[str, Any]] = {}

    def put(self, kind: str, record: dict[str, Any]) -> dict[str, Any]:
        rec = dict(record)
        rec.setdefault("id", str(uuid.uuid4()))
        self._data[(kind, rec["id"])] = rec
        return dict(rec)

    def get(self, kind: str, record_id: str) -> dict[str, Any] | None:
        rec = self._data.get((kind, record_id))
        return dict(rec) if rec else None

    def list(self, kind: str) -> list[dict[str, Any]]:
        return [dict(v) for (k, _), v in self._data.items() if k == kind]


class PostgresStore:
    """Stores records as JSONB. Creates its table on first use."""

    def __init__(self, database_url: str) -> None:
        import psycopg

        self._conn = psycopg.connect(database_url, autocommit=True)
        self._conn.execute(
            "CREATE TABLE IF NOT EXISTS records ("
            " kind text NOT NULL, id text NOT NULL, data jsonb NOT NULL,"
            " created_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY (kind, id))"
        )

    def put(self, kind: str, record: dict[str, Any]) -> dict[str, Any]:
        rec = dict(record)
        rec.setdefault("id", str(uuid.uuid4()))
        self._conn.execute(
            "INSERT INTO records (kind, id, data) VALUES (%s, %s, %s::jsonb) "
            "ON CONFLICT (kind, id) DO UPDATE SET data = EXCLUDED.data",
            (kind, rec["id"], json.dumps(rec)),
        )
        return rec

    def get(self, kind: str, record_id: str) -> dict[str, Any] | None:
        row = self._conn.execute("SELECT data FROM records WHERE kind = %s AND id = %s", (kind, record_id)).fetchone()
        return row[0] if row else None

    def list(self, kind: str) -> list[dict[str, Any]]:
        rows = self._conn.execute("SELECT data FROM records WHERE kind = %s ORDER BY created_at", (kind,)).fetchall()
        return [r[0] for r in rows]


def build_store(database_url: str | None) -> Store:
    return PostgresStore(database_url) if database_url else MemoryStore()


class LogSink(Protocol):
    def emit(self, record: dict[str, Any]) -> None: ...


class CloudWatchSink:
    """AWS adapter: one PutLogEvents call per gateway call record. Not exercised offline."""

    def __init__(self, log_group: str, log_stream: str, region: str = "us-east-1", client: Any | None = None) -> None:
        self._group, self._stream = log_group, log_stream
        if client is None:
            import boto3

            client = boto3.client("logs", region_name=region)
        self._client = client

    def emit(self, record: dict[str, Any]) -> None:
        self._client.put_log_events(
            logGroupName=self._group,
            logStreamName=self._stream,
            logEvents=[{"timestamp": int(time.time() * 1000), "message": json.dumps(record, sort_keys=True)}],
        )
