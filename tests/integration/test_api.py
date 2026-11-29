"""
End-to-end API integration tests covering every /api route across F01-F05 and P01-P05
with the in-memory repository store.
"""

from fastapi.testclient import TestClient
from backend.app.main import app


def test_health_and_scenarios_and_stats():
    with TestClient(app) as client:
        h = client.get("/health")
        assert h.status_code == 200
        assert h.json()["status"] == "ok"
        assert h.json()["storage"] in ("memory", "mongodb")

        sc = client.get("/api/scenarios")
        assert sc.status_code == 200
        assert len(sc.json()) == 10

        stats = client.get("/api/stats/overview")
        assert stats.status_code == 200
        assert stats.json()["total_runs"] >= 1


def test_end_to_end_faults_and_controls_via_api():
    with TestClient(app) as client:
        # Run all 5 faults and all 5 controls through POST /api/runs
        for sid in ["F01", "F02", "F03", "F04", "F05"]:
            res = client.post("/api/runs", json={"scenario_id": sid})
            assert res.status_code == 201
            run_data = res.json()
            assert run_data["failure_detected"] is True
            run_id = run_data["run_id"]

            # Trace retrieval
            trace_res = client.get(f"/api/runs/{run_id}/trace")
            assert trace_res.status_code == 200
            assert len(trace_res.json()) >= 5

            # Autopsy diagnosis
            diag_res = client.post(f"/api/runs/{run_id}/autopsy")
            assert diag_res.status_code == 200
            diag = diag_res.json()
            assert diag["verdict"] == "FAIL"
            assert diag["candidate_step_id"] is not None

            # Fetch diagnosis by diagnosis_id
            get_diag = client.get(f"/api/diagnoses/{diag['diagnosis_id']}")
            assert get_diag.status_code == 200
            assert get_diag.json()["run_id"] == run_id

        for sid in ["P01", "P02", "P03", "P04", "P05"]:
            res = client.post("/api/runs", json={"scenario_id": sid})
            assert res.status_code == 201
            run_data = res.json()
            assert run_data["failure_detected"] is False
            diag_res = client.post(f"/api/runs/{run_data['run_id']}/autopsy")
            assert diag_res.status_code == 200
            assert diag_res.json()["verdict"] == "PASS"


def test_runs_pagination_filtering_and_import():
    with TestClient(app) as client:
        list_res = client.get("/api/runs?status=failed&limit=2&offset=0")
        assert list_res.status_code == 200
        body = list_res.json()
        assert "items" in body and "total" in body
        assert len(body["items"]) <= 2

        imp_res = client.post(
            "/api/runs/import",
            json={
                "agent_name": "ExternalTestAgent",
                "input_summary": "Imported trace test",
                "trace_data": [
                    {"component": "intake", "event_type": "model", "status": "success", "input": {"q": "hi"}, "output": {"a": "ok"}},
                    {"component": "execute_refund", "event_type": "tool", "status": "failure", "input": {"order_id": "SYN-1003"}, "output": {"error": "missing amount"}},
                ],
            },
        )
        assert imp_res.status_code == 201
        assert imp_res.json()["run"]["total_events"] == 2


def test_experiments_fixes_and_reports_routes():
    with TestClient(app) as client:
        # Create F01 run + autopsy
        run_id = client.post("/api/runs", json={"scenario_id": "F01"}).json()["run_id"]
        diag = client.post(f"/api/runs/{run_id}/autopsy").json()

        # Run replay experiment
        exp_res = client.post(
            "/api/experiments",
            json={
                "run_id": run_id,
                "diagnosis_id": diag["diagnosis_id"],
                "intervention": {
                    "type": "replace_output",
                    "target_event_id": diag["candidate_step_id"],
                    "replacement_payload": {"eligible": False, "source": "official_policy_2026"},
                },
                "repetitions": 3,
            },
        )
        assert exp_res.status_code == 200
        exp = exp_res.json()
        assert exp["status"] == "done"
        assert exp["replay_verdict"] == "PASS"
        assert exp["success_proportion"] == 1.0
        assert exp["sandbox_verified"] is True

        # Fetch experiment by ID
        get_exp = client.get(f"/api/experiments/{exp['experiment_id']}")
        assert get_exp.status_code == 200
        assert len(get_exp.json()["baseline_events"]) >= 5
        assert len(get_exp.json()["replay_events"]) >= 5

        # Create FixVersion and evaluate
        fix_res = client.post(
            "/api/fixes",
            json={
                "name": "Trust Boundary Guard",
                "description": "Reject customer policy overrides",
                "category": "policy_trust_boundary",
            },
        )
        assert fix_res.status_code == 201
        fix_id = fix_res.json()["fix_id"]

        eval_res = client.post(f"/api/fixes/{fix_id}/evaluate")
        assert eval_res.status_code == 200
        ev = eval_res.json()
        assert ev["break_rate"] == 0.0
        assert ev["rescued_count"] >= 1
        assert ev["verdict"] == "ACCEPTED"

        # Fetch Forensic Report (JSON + Markdown)
        rep_res = client.get(f"/api/reports/{run_id}")
        assert rep_res.status_code == 200
        rep = rep_res.json()
        assert "observed" in rep["json_report"]
        assert "detected" in rep["json_report"]
        assert "hypothesis" in rep["json_report"]
        assert "replay_supported" in rep["json_report"]
        assert "[Observed]" in rep["markdown"]
        assert "[Replay-Supported]" in rep["markdown"]
