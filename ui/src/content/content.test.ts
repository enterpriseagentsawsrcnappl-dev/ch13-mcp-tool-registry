import { describe, expect, it } from 'vitest';
import { GLOSSARY } from './glossary';
import { QUESTIONS } from './quizzes';
import { CRITERIA, NOT_EXERCISED } from './about';
import { TOOLS_FRAMEWORKS } from './tools';
import { CODE_FILES } from './codeExplainer';

describe('term glossary', () => {
  it('has at least 12 terms, each with a term, a definition and a location', () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(12);
    for (const g of GLOSSARY) {
      expect(g.term.trim()).not.toBe('');
      expect(g.definition.trim()).not.toBe('');
      expect(g.where.trim()).not.toBe('');
    }
  });

  it('has no duplicate terms', () => {
    const names = GLOSSARY.map((g) => g.term);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('check my understanding', () => {
  it('has at least 7 questions with four options and one correct index', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(7);
    for (const q of QUESTIONS) {
      expect(q.options).toHaveLength(4);
      expect(Number.isInteger(q.answer)).toBe(true);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length);
      expect(new Set(q.options).size).toBe(4);
      expect(q.explanation.trim()).not.toBe('');
    }
  });

  it('gives each question a unique id', () => {
    const ids = QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('about this project', () => {
  it('quotes the README not-exercised list with six items', () => {
    expect(NOT_EXERCISED).toHaveLength(6);
    expect(NOT_EXERCISED[2]).toContain('streamable HTTP');
  });

  it('gives every PRD acceptance criterion a status', () => {
    expect(CRITERIA.length).toBeGreaterThanOrEqual(4);
    for (const c of CRITERIA) {
      expect(['Met offline', 'Not run']).toContain(c.status);
      expect(c.evidence.trim()).not.toBe('');
    }
  });
});

describe('tools and frameworks', () => {
  it('lists versions and never names Azure, Redis, OpenTelemetry or LangChain', () => {
    const text = JSON.stringify(TOOLS_FRAMEWORKS).toLowerCase();
    for (const banned of ['azure', 'redis', 'opentelemetry', 'langchain', 'langgraph']) {
      expect(text).not.toContain(banned);
    }
    for (const t of TOOLS_FRAMEWORKS) expect(t.version.trim()).not.toBe('');
  });

  it('includes the pinned Python dependencies from pyproject.toml', () => {
    const names = TOOLS_FRAMEWORKS.map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(['FastAPI', 'Uvicorn', 'Pydantic', 'jsonschema']));
    expect(TOOLS_FRAMEWORKS.find((t) => t.name === 'FastAPI')?.version).toBe('0.169.0');
  });
});

describe('code explainer', () => {
  it('covers every app module and has excerpts for each file', () => {
    const paths = CODE_FILES.map((f) => f.path);
    for (const p of ['app/main.py', 'app/gateway.py', 'app/registry.py', 'app/tools.py', 'app/agent.py', 'app/llm.py', 'app/store.py', 'app/mcp_server.py', 'app/seed.py', 'app/config.py']) {
      expect(paths).toContain(p);
    }
    for (const f of CODE_FILES) expect(f.excerpts.length).toBeGreaterThan(0);
  });
});
