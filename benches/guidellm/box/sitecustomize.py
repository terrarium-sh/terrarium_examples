"""Compatibility shims for GuideLLM 0.3.1.

1. httpx.HTTPStatusError cannot be unpickled from worker processes because
   request/response are keyword-only. Convert it to a picklable RuntimeError.
2. OpenCode Go reasoning models stream `delta.reasoning_content`; GuideLLM
   0.3.1 only extracts `delta.content`, so TTFT/ITL become invalid.
"""

import httpx


def _reduce(self):
    return RuntimeError, (str(self),)


httpx.HTTPStatusError.__reduce__ = _reduce

try:
    from guidellm.backend.openai import OpenAIHTTPBackend
except Exception:  # pragma: no cover - only when GuideLLM is absent
    pass
else:
    _extract = OpenAIHTTPBackend._extract_completions_delta_content

    @staticmethod
    def _extract_with_reasoning(type_, data):
        content = _extract(type_, data)
        if content:
            return content
        if type_ == "chat_completions":
            choices = data.get("choices") or []
            if choices:
                delta = choices[0].get("delta") or {}
                return delta.get("reasoning_content") or delta.get("reasoning")
        return None

    OpenAIHTTPBackend._extract_completions_delta_content = _extract_with_reasoning
