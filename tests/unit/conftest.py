import json
import time
from pathlib import Path

import pytest

from app import tools
from app.agent import RegistryAgent
from app.config import Settings
from app.gateway import ToolGateway
from app.llm import OfflineModel
from app.registry import ToolRegistry
from app.seed import seed
from app.store import MemoryStore

ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = ROOT / "manifests" / "tool-manifest.json"


@pytest.fixture
def manifest_data():
    return json.loads(MANIFEST_PATH.read_text())


@pytest.fixture
def registry():
    return ToolRegistry.from_file(MANIFEST_PATH)


@pytest.fixture
def store():
    s = MemoryStore()
    seed(s)
    return s


class CountingTransport:
    """Records every call that reaches a server, so tests can prove a call never got there."""

    def __init__(self, reply=None, error=None, delay=0.0):
        self.calls = []
        self.reply = reply
        self.error = error
        self.delay = delay

    def call(self, spec, arguments):
        self.calls.append((spec.name, dict(arguments)))
        if self.delay:
            time.sleep(self.delay)
        if self.error:
            raise self.error
        return self.reply


@pytest.fixture
def gateway(registry, store):
    tools.bind_store(store)
    return ToolGateway(registry, store)


@pytest.fixture
def agent(gateway):
    return RegistryAgent(gateway, OfflineModel())


@pytest.fixture
def settings():
    return Settings(model_provider="offline")
