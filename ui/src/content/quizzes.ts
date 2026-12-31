export interface QuizQuestion {
  id: string;
  question: string;
  /** Exactly four options. */
  options: string[];
  /** Zero-based index of the single correct option. */
  answer: number;
  explanation: string;
}

/** Each question can be answered from this project's code or README. */
export const QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'For every call, which check runs first inside ToolGateway?',
    options: [
      'The input schema validation',
      'The transport call with its timeout',
      'The allowlist check (deny by default)',
      'The write of the call record',
    ],
    answer: 2,
    explanation: 'ToolGateway._run checks the allowlist first. The schema check, the transport call and the output checks come after it.',
  },
  {
    id: 'q2',
    question: 'What does a call return when its arguments fail the tool\'s input_schema?',
    options: [
      'Outcome succeeded with an empty output',
      'Outcome failed with TOOL_TIMEOUT',
      'Outcome invalid with SCHEMA_INVALID, HTTP 422, and no transport call',
      'Outcome denied with HTTP 403',
    ],
    answer: 2,
    explanation: 'The gateway validates the arguments before it looks up a transport. The route maps invalid to HTTP 422.',
  },
  {
    id: 'q3',
    question: 'Why does the manifest reject unknown fields instead of ignoring them?',
    options: [
      'To make parsing faster',
      'So that a misspelled security field cannot be silently ignored',
      'Because JSON Schema does not allow extra keys anywhere',
      'To hide the tool owner from reviewers',
    ],
    answer: 1,
    explanation: 'ToolSpec and Manifest use extra="forbid". A misspelled control would otherwise be dropped and the tool would run without it.',
  },
  {
    id: 'q4',
    question: 'Which calls are retried by the gateway?',
    options: [
      'Every tool, including writes',
      'Read-only tools, once more after a transport or tool error',
      'Any call that times out',
      'Only tickets.create',
    ],
    answer: 1,
    explanation: 'MAX_ATTEMPTS_READ_ONLY is 2 for read-only tools and 1 for everything else. A timeout returns at once and is not retried.',
  },
  {
    id: 'q5',
    question: 'A tool does not answer within its timeout_ms. What is recorded?',
    options: [
      'Outcome succeeded, because no error was raised',
      'Outcome failed with TOOL_TIMEOUT, not retried',
      'Outcome denied with TOOL_NOT_ALLOWED',
      'Outcome invalid with SCHEMA_INVALID',
    ],
    answer: 1,
    explanation: 'The gateway returns TOOL_TIMEOUT straight away. A timeout is a failure and is never reported as success.',
  },
  {
    id: 'q6',
    question: 'What does the call record hold about the arguments?',
    options: [
      'The full argument values',
      'A hash of the argument values',
      'The sorted argument names only',
      'Nothing about the arguments',
    ],
    answer: 2,
    explanation: '_log writes argument_keys, which is sorted(arguments). The values are not stored, so personal data in them stays out of the log.',
  },
  {
    id: 'q7',
    question: 'Why does the offline planner in app/llm.py never propose tickets.create?',
    options: [
      'The tool is missing from the manifest',
      'Writes run only from an explicit REST or MCP call, never from model text',
      'The planner times out on write tools',
      'Writes are always masked to nothing',
    ],
    answer: 1,
    explanation: 'RegistryAgent passes the planner only the read-only tools, and the offline planner has no rule for tickets.create. Writes need an explicit call.',
  },
  {
    id: 'q8',
    question: 'What does GET /v1/tools return for an agent id that has no allowlist record?',
    options: [
      'HTTP 403 with TOOL_NOT_ALLOWED',
      'An empty list',
      'Every tool in the manifest',
      'HTTP 500',
    ],
    answer: 1,
    explanation: 'allowed_tools returns an empty list when there is no record, so the agent sees no tools. Deny by default.',
  },
  {
    id: 'q9',
    question: 'How does the gateway answer a call to a tool name that does not exist, compared with one that exists but is not allowed?',
    options: [
      'Different codes, so the caller can tell them apart',
      'The same TOOL_NOT_ALLOWED answer, so the registry cannot be probed',
      'The unknown name returns SCHEMA_INVALID',
      'The unknown name is logged but not answered',
    ],
    answer: 1,
    explanation: 'Both cases go through the same denied branch in _run, with the code TOOL_NOT_ALLOWED.',
  },
];
