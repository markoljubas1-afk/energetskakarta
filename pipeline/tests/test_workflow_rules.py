"""Workflow rule: a scheduled workflow must be switched on deliberately.

A fresh repository has no secrets. Without the switch, `live-hourly` alone would fail 24 times a day until
the ENTSO-E token arrives, and the noise would bury the first real failure. Every job of a workflow with a
`schedule` trigger therefore runs on schedule only when its repository variable says so; manual runs are
never gated, so a missing secret still fails loudly when a person starts the run.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path
from typing import Any

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"
# the switch alone, or in brackets as the first condition of a longer one
GATE = re.compile(
    r"^(\()?github\.event_name != 'schedule' \|\| "
    r"vars\.(?P<switch>SCHEDULE_[A-Z]+(?:_[A-Z]+)*) == 'true'(?(1)\) && .+)$"
)
# which switch a workflow belongs to: the secrets it needs arrive together
EXPECTED = {
    "osm-scheduled.yml": "SCHEDULE_OSM",
    "emodnet-update.yml": "SCHEDULE_OSM",
    "geothermal-update.yml": "SCHEDULE_OSM",
    "eurostat-update.yml": "SCHEDULE_OSM",
    "images-update.yml": "SCHEDULE_OSM",
    "energy-daily.yml": "SCHEDULE_ENTSOE",
    "live-hourly.yml": "SCHEDULE_ENTSOE",
    "live-days.yml": "SCHEDULE_ENTSOE",
    "gas-daily.yml": "SCHEDULE_GAS",
    "hep-daily.yml": "SCHEDULE_HEP",
    "prices-daily.yml": "SCHEDULE_ENTSOE",
    "capacity-monthly.yml": "SCHEDULE_ENTSOE",
    "projections.yml": "SCHEDULE_OSM",
    "exchange-monthly.yml": "SCHEDULE_ENTSOE",
    # the hourly "now" is its own decision: the weekly history can run without publishing every hour
    "air-hourly.yml": "SCHEDULE_AIR_HOURLY",
    "air-update.yml": "SCHEDULE_AIR",
}
# keepalive keeps every schedule alive, so it runs when any switch is on
KEEPALIVE = "keepalive.yml"
# the trigger worker (infra/trigger-worker) starts these with `trigger: worker`; their switch gates that run
# too, so switching a variable off stops the job however it is started (tasks/todo.md, Z5 step 3b)
WORKER_GATE = re.compile(
    r"^\(github\.event_name != 'schedule' && inputs\.trigger != 'worker'\) \|\| "
    r"vars\.(?P<switch>SCHEDULE_[A-Z]+(?:_[A-Z]+)*) == 'true'$"
)
WORKER_GATED = {"air-hourly.yml", "air-update.yml"}


def load(path: Path) -> dict[Any, Any]:
    document = yaml.safe_load(path.read_text(encoding="utf-8"))
    assert isinstance(document, dict)
    return document


def triggers(document: dict[Any, Any]) -> dict[str, Any]:
    # YAML 1.1 reads the key `on` as the boolean True
    on = document.get("on", document.get(True))
    assert isinstance(on, dict)
    return on


def scheduled() -> list[Path]:
    return [path for path in sorted(WORKFLOWS.glob("*.yml")) if "schedule" in triggers(load(path))]


def test_the_scheduled_workflows_are_the_known_ones() -> None:
    # a new scheduled workflow has to be given a switch here, on purpose
    assert {path.name for path in scheduled()} == {*EXPECTED, KEEPALIVE}


@pytest.mark.parametrize("name", sorted({*EXPECTED, KEEPALIVE}))
def test_every_job_runs_on_schedule_only_when_switched_on(name: str) -> None:
    document = load(WORKFLOWS / name)
    assert "workflow_dispatch" in triggers(document), "a gated workflow must stay startable by hand"
    jobs = document["jobs"]
    assert jobs
    if name == KEEPALIVE:
        condition = " ".join(str(jobs["keepalive"]["if"]).split())
        assert condition.startswith("github.event_name != 'schedule' ||")
        for switch in set(EXPECTED.values()):
            assert f"vars.{switch} == 'true'" in condition, f"keepalive ignores {switch}"
        return
    gate = WORKER_GATE if name in WORKER_GATED else GATE
    for job_id, job in jobs.items():
        match = gate.match(" ".join(str(job.get("if", "")).split()))
        assert match is not None, f"{name}: job {job_id} has no schedule switch"
        assert match.group("switch") == EXPECTED[name]


@pytest.mark.parametrize("name", sorted(WORKER_GATED))
def test_a_workflow_the_worker_starts_declares_its_input(name: str) -> None:
    # GitHub refuses a dispatch whose input the workflow does not declare (HTTP 422)
    dispatch = triggers(load(WORKFLOWS / name))["workflow_dispatch"]
    assert isinstance(dispatch, dict)
    trigger = dispatch["inputs"]["trigger"]
    assert trigger["required"] is False
    assert trigger.get("default", "") == ""


def test_the_worker_gate_lets_a_person_through_and_stops_the_worker_without_its_switch() -> None:
    assert WORKER_GATE.match(
        "(github.event_name != 'schedule' && inputs.trigger != 'worker') || vars.SCHEDULE_AIR == 'true'"
    )
    assert not WORKER_GATE.match("github.event_name != 'schedule' || vars.SCHEDULE_AIR == 'true'")


def test_the_switch_cannot_be_hidden_in_a_longer_condition() -> None:
    assert GATE.match("github.event_name != 'schedule' || vars.SCHEDULE_OSM == 'true'")
    assert GATE.match("(github.event_name != 'schedule' || vars.SCHEDULE_OSM == 'true') && always()")
    # without brackets `&&` binds first and a schedule run would always pass
    assert not GATE.match("github.event_name != 'schedule' || vars.SCHEDULE_OSM == 'true' && always()")
    assert not GATE.match("always() || (github.event_name != 'schedule' || vars.SCHEDULE_OSM == 'true')")


def steps_running(job: dict[Any, Any], command: str) -> list[int]:
    return [i for i, step in enumerate(job["steps"]) if command in str(step.get("run", ""))]


# the download itself; the step that stops it names the program too, but not its arguments
DOWNLOAD = "energymap osm download --data-dir"


@pytest.mark.parametrize(("name", "build_job"), [("osm-scheduled.yml", "update"), ("osm-build.yml", "build")])
def test_a_download_that_cannot_reach_geofabrik_is_tried_again_on_another_runner(
    name: str, build_job: str
) -> None:
    """Geofabrik refuses some GitHub runners and not others (L-082; 2026-11-19, 2026-11-27, 2026-12-09): a
    second try on the same runner meets the same refusal, so it runs as a job of its own, on a new machine.
    The build takes the extracts from this run's cache and never reaches Geofabrik itself. The manual build
    works the same way: on 2026-12-09 it failed three times in a row without it."""
    jobs = load(WORKFLOWS / name)["jobs"]
    first, again, update = jobs["download"], jobs["download-again"], jobs[build_job]
    for job in (first, again):
        # 4.4 GB took an hour at 1.3 MB/s (D-4) and over three hours at the 0.33-0.5 MB/s of 2026-12-14, when
        # 120 minutes stopped both tries in Italy (D-7); a hosted job may run 6 hours, and no longer
        assert 330 <= job["timeout-minutes"] <= 360
        download = steps_running(job, DOWNLOAD)
        diagnostic = steps_running(job, "getent ahosts download.geofabrik.de")
        assert len(download) == 1 and len(diagnostic) == 1
        assert diagnostic[0] < download[0]
        assert "|| echo" in job["steps"][diagnostic[0]]["run"]  # the diagnostic never fails the job
        saves = [s for s in job["steps"] if str(s.get("uses", "")).startswith("actions/cache/save@")]
        assert saves[0]["with"]["key"] == "osm-raw-${{ github.run_id }}"
        assert saves[0]["if"] == "steps.fetch.outcome == 'success'"
    # the first try may fail without failing the run; the second may not
    fetch = first["steps"][steps_running(first, DOWNLOAD)[0]]
    assert fetch["continue-on-error"] is True
    assert first["outputs"]["ok"] == f"${{{{ steps.{fetch['id']}.outcome == 'success' }}}}"
    assert "continue-on-error" not in again["steps"][steps_running(again, DOWNLOAD)[0]]
    # D-5 (2026-12-13): a slow download must end as a failed step, not a cancelled job. A cancelled job skips
    # `download-again`; so the step has its own limit, with room left in the job to keep what it fetched.
    assert fetch["timeout-minutes"] <= first["timeout-minutes"] - 10
    # ...and the step alone fits the 4.4 GB at ~0.25 MB/s (D-7)
    assert fetch["timeout-minutes"] >= 300
    first_saves = [s for s in first["steps"] if str(s.get("uses", "")).startswith("actions/cache/save@")]
    assert [(s["with"]["key"], s["if"]) for s in first_saves] == [
        ("osm-raw-${{ github.run_id }}", "steps.fetch.outcome == 'success'"),
        ("osm-raw-partial-${{ github.run_id }}", "steps.fetch.outcome != 'success'"),
    ]
    # D-6 (2026-12-14): the time limit fails the step but leaves its program running; it was still writing
    # Italy when the partial save read the folder, tar gave up, and nothing was kept. So the download is
    # stopped, and its half file removed, after the download and before that save; the stop never fails.
    steps = first["steps"]
    stops = steps_running(first, "pkill")
    keys = [str(s.get("with", {}).get("key", "")) for s in steps]
    partial = next(i for i, key in enumerate(keys) if key.startswith("osm-raw-partial-"))
    assert len(stops) == 1
    assert steps_running(first, DOWNLOAD)[0] < stops[0] < partial
    stop = steps[stops[0]]
    assert stop["if"] == "steps.fetch.outcome != 'success'"
    assert "continue-on-error" not in stop
    lines = [line.strip() for line in stop["run"].splitlines() if line.strip()]
    assert lines[0] == "pkill -TERM -f 'energymap osm download' || true"
    assert "pkill -KILL -f 'energymap osm download' || true" in lines
    assert lines[-1] == "rm -f data/raw/*.part"
    # ...and the second try starts from what the first one finished (the MD5 check skips those countries)
    again_restore = [s for s in again["steps"] if str(s.get("uses", "")).startswith("actions/cache/restore@")]
    assert len(again_restore) == 1
    assert again_restore[0]["with"]["key"] == "osm-raw-partial-${{ github.run_id }}"
    assert again_restore[0]["with"]["restore-keys"] == "osm-raw-"
    assert len([s for s in again["steps"] if str(s.get("uses", "")).startswith("actions/cache/save@")]) == 1
    assert again["needs"] == "download"
    assert "needs.download.outputs.ok != 'true'" in again["if"]
    assert set(update["needs"]) == {"download", "download-again"}
    condition = " ".join(str(update["if"]).split())
    assert "always()" in condition
    assert "(needs.download.outputs.ok == 'true' || needs.download-again.result == 'success')" in condition
    assert steps_running(update, DOWNLOAD) == []
    restore = next(s for s in update["steps"] if str(s.get("uses", "")).startswith("actions/cache/restore@"))
    assert restore["with"]["key"] == "osm-raw-${{ github.run_id }}"
    assert restore["with"]["fail-on-cache-miss"] is True


def test_a_failed_weekly_update_is_reported_whichever_job_failed() -> None:
    jobs = load(WORKFLOWS / "osm-scheduled.yml")["jobs"]
    report = jobs["report"]
    assert set(report["needs"]) == {"download", "download-again", "update"}
    condition = " ".join(str(report["if"]).split())
    assert "always()" in condition and "github.event_name == 'schedule'" in condition
    assert "needs.update.result != 'success'" in condition
    assert "needs.download.result != 'skipped'" in condition  # a switched-off schedule is not a failure
    assert steps_running(report, "gh issue create")
    assert report["permissions"] == {"issues": "write"}


def test_the_list_of_possible_doubles_never_fails_a_run() -> None:
    jobs = load(WORKFLOWS / "osm-scheduled.yml")["jobs"]
    # the pages are rebuilt only after a successful run
    assert jobs["doubles"]["continue-on-error"] is True
    assert jobs["doubles"]["permissions"] == {"issues": "write"}
    assert "!cancelled()" in jobs["doubles"]["if"]  # `download-again` is skipped on a good day
    for name, job in (("osm-scheduled.yml", "update"), ("osm-build.yml", "build")):
        steps = load(WORKFLOWS / name)["jobs"][job]
        (index,) = steps_running(steps, "energymap doubles-check")
        assert steps["steps"][index]["continue-on-error"] is True


def test_the_pages_deploy_waits_for_its_project_name() -> None:
    deploy = load(WORKFLOWS / "web.yml")["jobs"]["deploy"]
    assert "vars.PAGES_PROJECT != ''" in deploy["if"]
    jobs = load(WORKFLOWS / "web.yml")["jobs"]
    # the checks are never gated by the project name; they run whenever the code may have changed
    assert jobs["check"]["if"] == "github.event_name != 'workflow_run'"
    assert "if" not in jobs["e2e"]  # follows the check through `needs`


def test_a_data_run_deploys_without_repeating_the_tests_but_never_untested_code() -> None:
    """After a data workflow the code is unchanged: the pages are rebuilt and deployed without the 25
    minutes of e2e. The commit must still have passed them at its own push, and a code run deploys only
    when its own e2e succeeded."""
    deploy = load(WORKFLOWS / "web.yml")["jobs"]["deploy"]
    condition = " ".join(str(deploy["if"]).split())
    assert condition.startswith("always() &&")  # otherwise skipped tests would skip the deploy too
    assert "github.event.workflow_run.conclusion == 'success'" in condition
    assert "needs.e2e.result == 'success'" in condition
    guard = next(step for step in deploy["steps"] if "passed its own tests" in str(step.get("name", "")))
    assert guard["if"] == "github.event_name == 'workflow_run'"
    assert '--commit "$code"' in guard["run"] and "--status success" in guard["run"]
    assert '[ -z "$code" ]' in guard["run"]  # an empty --commit would match any run
    assert deploy["steps"].index(guard) < next(
        index for index, step in enumerate(deploy["steps"]) if "wrangler-action" in str(step.get("uses", ""))
    )
    assert deploy["permissions"]["actions"] == "read"


def test_the_deploy_guard_asks_for_the_last_commit_that_changed_the_code() -> None:
    """A commit outside the push filter (the plan in tasks/) gets no push run. Asking for one for the newest
    commit blocked every deploy from 5 to 7 December (L-096); the guard asks for the newest commit that
    changed the filtered paths, and so must name exactly those paths, with the history to find it."""
    workflow = load(WORKFLOWS / "web.yml")
    deploy = workflow["jobs"]["deploy"]
    guard = next(step for step in deploy["steps"] if "passed its own tests" in str(step.get("name", "")))
    found = re.search(r"code=\$\(git log -1 --first-parent --format=%H -- (?P<paths>[^)]+)\)", guard["run"])
    assert found, guard["run"]
    push_paths = workflow[True]["push"]["paths"]  # PyYAML reads the key `on` as True
    assert sorted(found["paths"].split()) == sorted(path.removesuffix("**") for path in push_paths)
    checkout = next(
        step for step in deploy["steps"] if str(step.get("uses", "")).startswith("actions/checkout")
    )
    assert checkout["with"]["fetch-depth"] == 0  # a shallow clone holds only the newest commit
    # the paths are read where the step runs: the job's default directory is web/, where they name nothing
    # (every data run was refused from 7 to 8 December, L-099)
    workspace = "${{ github.workspace }}"
    directory = str(
        guard.get(
            "working-directory", deploy.get("defaults", {}).get("run", {}).get("working-directory", workspace)
        )
    )
    where = ROOT if directory == workspace else ROOT / directory
    listed = subprocess.run(
        ["git", "ls-files", "--", *found["paths"].split()],
        cwd=where,
        capture_output=True,
        text=True,
        check=True,
    )
    assert {line.split("/")[0] for line in listed.stdout.splitlines()} >= {"web", "pipeline", ".github"}


def test_the_deploy_guard_finds_the_merge_commit_not_the_branch_commit_it_merged(tmp_path: Path) -> None:
    """A pull request merged with a merge commit gets its push run on the merge commit; its own commits ran
    only as a pull request. Without --first-parent git log finds the branch commit, and every data run was
    refused from 9 to 12 December (L-112). The guard's own command is run on a small history like main's."""
    deploy = load(WORKFLOWS / "web.yml")["jobs"]["deploy"]
    guard = next(step for step in deploy["steps"] if "passed its own tests" in str(step.get("name", "")))
    found = re.search(r"code=\$\((?P<command>git log [^)]+)\)", guard["run"])
    assert found, guard["run"]

    def git(*args: str) -> str:
        return subprocess.run(
            ["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", *args],
            cwd=tmp_path,
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()

    git("init", "-q", "-b", "main")
    (tmp_path / "web").mkdir()
    (tmp_path / "web" / "app.ts").write_text("1\n")
    git("add", ".")
    git("commit", "-q", "-m", "start")
    git("checkout", "-q", "-b", "feature")
    (tmp_path / "web" / "app.ts").write_text("2\n")
    git("commit", "-q", "-am", "change on the branch")
    branch_commit = git("rev-parse", "HEAD")
    git("checkout", "-q", "main")
    git("merge", "-q", "--no-ff", "-m", "merge the pull request", "feature")
    merge_commit = git("rev-parse", "HEAD")
    (tmp_path / "tasks.md").write_text("plan\n")
    git("add", ".")
    git("commit", "-q", "-m", "a plan commit outside the push filter")

    command = found["command"].split()
    assert command[0] == "git"
    assert git(*command[1:]) == merge_commit != branch_commit


def test_code_runs_and_data_runs_cannot_cancel_one_another() -> None:
    """Three concurrency groups: a push's tests are not cancelled by a data refresh, and a data workflow
    that failed or was skipped (its schedule switch is off) cancels nothing at all."""
    group = load(WORKFLOWS / "web.yml")["concurrency"]["group"]
    assert "github.event_name != 'workflow_run' && 'code'" in group
    assert "github.event.workflow_run.conclusion == 'success' && 'data' || 'idle'" in group


def test_dependabot_pull_requests_get_checks_but_no_preview() -> None:
    """Dependabot's pull requests get no Actions secrets: their preview deploy could only fail (D-3)."""
    condition = " ".join(str(load(WORKFLOWS / "web.yml")["jobs"]["deploy"]["if"]).split())
    assert "github.event.pull_request.user.login != 'dependabot[bot]'" in condition
    # still deployed on a push (a merged Dependabot update included) and after a data run
    assert "github.event_name == 'push' ||" in condition


def test_maplibre_and_its_style_spec_move_together() -> None:
    """Two versions of the style spec give two StyleSpecification types that do not match (D-2)."""
    npm = next(
        u for u in load(ROOT / ".github" / "dependabot.yml")["updates"] if u["package-ecosystem"] == "npm"
    )
    groups = list(npm["groups"].items())
    name, group = groups[0]
    assert name == "maplibre" and "update-types" not in group
    assert set(group["patterns"]) == {"maplibre-gl", "@maplibre/maplibre-gl-style-spec"}


def test_the_trigger_worker_only_starts_workflows_a_person_could_start() -> None:
    """The Cloudflare Worker (infra/trigger-worker) starts workflows by file name. A renamed workflow, or
    one without a manual trigger, would fail there every hour, far from this repository's own checks."""
    worker = WORKFLOWS.parents[1] / "infra" / "trigger-worker" / "src" / "index.js"
    named = set(re.findall(r'"([a-z-]+\.yml)"', worker.read_text(encoding="utf-8")))
    assert named == {
        "live-hourly.yml",
        "energy-daily.yml",
        "hep-daily.yml",
        "gas-daily.yml",
        "prices-daily.yml",
        "air-hourly.yml",
        "air-update.yml",
    }
    # the ones it tells that it starts them are exactly the ones whose switch gates it
    gated = re.search(r"const GATED = new Set\(\[([^\]]*)\]\)", worker.read_text(encoding="utf-8"))
    assert gated is not None
    assert set(re.findall(r'"([a-z-]+\.yml)"', gated.group(1))) == WORKER_GATED
    for name in named:
        triggers = yaml.safe_load((WORKFLOWS / name).read_text(encoding="utf-8"))[True]
        assert "workflow_dispatch" in triggers, name
