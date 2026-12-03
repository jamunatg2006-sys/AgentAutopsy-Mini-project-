# 07 – AI Models and API Integration

---

## 1. Model, Provider & Configuration
- **Provider:** Google Gemini API via the official `google-genai` Python SDK (`from google import genai`).
- **Default Model:** `gemini-2.5-flash` (configured in `backend/app/config.py` via `GEMINI_MODEL`).
- **API Key Configuration:** Loaded from `.env` (`GEMINI_API_KEY`) via `pydantic-settings` (`get_settings()`). Never hardcoded or exposed in frontend code.
- **Trigger Function:** `GeminiDiagnosisAssistant.generate_diagnosis()` in `backend/app/diagnosis/llm_assistant.py`.

---

## 2. Prompt Engineering & Structured Output

`build_diagnosis_prompt()` sends:
1. `Run ID` & `Task Goal` (`run.input_summary`)
2. `Failure Symptoms` (`eval_result.symptoms`)
3. `Trace Events` (all `event_id`, `sequence`, `component`, `type`, `status`, `input`, `output`)
4. `Detected Rule Invariants` (`eval_result.rule_violations`)
5. Strict JSON schema instructions requiring `"candidate_step_id"`, `"category"`, `"confidence"`, `"causal_hypothesis"`, `"evidence_event_ids"`, and `"recommended_intervention"`.

**Code Snippet (`backend/app/diagnosis/llm_assistant.py`):**
```python
class GeminiProvider(LLMProvider):
    def __init__(self, api_key: str, model_name: str = "gemini-2.5-flash"):
        self.api_key = api_key
        self.model_name = model_name

    async def generate_json(self, prompt: str) -> Optional[Dict[str, Any]]:
        try:
            from google import genai
            client = genai.Client(api_key=self.api_key)
            response = client.models.generate_content(
                model=self.model_name,
                contents=prompt,
            )
            raw_text = (response.text or "").strip()
            # Strips ```json ... ``` markdown fences if present
            ...
            return json.loads(raw_text.strip())
        except Exception as exc:
            logger.warning("GeminiProvider call failed (%s); falling back to deterministic synthesis.", exc)
            return None
```

---

## 3. Anti-Hallucination & Fallback Mechanisms

1. **Invalid JSON / API Failure:** `GeminiProvider.generate_json()` catches any exception or JSON parse error and returns `None`. `GeminiDiagnosisAssistant` then automatically uses deterministic synthesis from `ranked_candidates` (`OfflineProvider` behavior).
2. **Evidence ID Validation:** Every `evidence_event_id` returned by Gemini is checked against `valid_event_ids = {e.event_id for e in events}`. Any fabricated ID is moved into `unsupported_claims` and cannot be cited as verified evidence.
3. **Zero-Key Offline Mode:** If `GEMINI_API_KEY` is missing or `"your_gemini_api_key_here"`, `GeminiDiagnosisAssistant` automatically selects `OfflineProvider` so the entire platform works offline with 0 API cost.

---

## 4. What Uses AI vs. Pure Python Logic
- **AI (Gemini):** Natural-language causal explanation & recommended intervention phrasing.
- **Pure Python:** Trace normalization, secret redaction, all 9 invariant rules, NetworkX graph traversal, candidate scoring, sandbox replay, event diffing, and regression metrics.
