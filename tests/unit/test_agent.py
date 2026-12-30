from app.agent import RegistryAgent
from app.llm import OfflineModel
from app.gateway import ToolGateway
from tests.unit.conftest import CountingTransport


def test_agent_calls_read_only_tools_from_its_allowlist(agent, store):
    run = agent.run("support-agent", "Find the policy article on expense claims")
    assert "knowledge.search" in [s["tool"] for s in run.steps]
    assert run.steps[0]["outcome"] == "succeeded"
    assert run.tools_listed == ["knowledge.search", "tickets.create", "tickets.search"]


def test_agent_never_plans_a_write_from_model_text(agent, store):
    run = agent.run("support-agent", "Please open a ticket for the printer on floor 2")
    assert "tickets.create" not in [s["tool"] for s in run.steps]
    assert len(store.list("ticket")) == 3


def test_agent_denies_tools_outside_its_allowlist(registry, store):
    # The reporting agent may not use knowledge.search, so the planner never sees it.
    gw = ToolGateway(registry, store, transports={"in_process": CountingTransport(reply={"hits": []})})
    run = RegistryAgent(gw, OfflineModel()).run("reporting-agent", "How do I file an expense claim policy?")
    assert "knowledge.search" not in run.tools_listed
    assert all(s["tool"] != "knowledge.search" for s in run.steps)


def test_agent_with_no_matching_task_runs_no_tools(agent):
    run = agent.run("support-agent", "hello there")
    assert run.steps == [] and run.summary == "no read-only tool fits this task"


def test_agent_run_for_unknown_agent_has_no_tools(agent):
    run = agent.run("nobody", "ticket status please")
    assert run.tools_listed == [] and run.steps == []
