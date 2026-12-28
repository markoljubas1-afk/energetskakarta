"""Workflow rule: a scheduled workflow must be switched on deliberately.

A fresh repository has no secrets. Without the switch, `live-hourly` alone would fail 24 times a day until
the ENTSO-E token arrives, and the noise would bury the first real failure. Every job of a workflow with a
`schedule` trigger therefore runs on schedule only when its repository variable says so; manual runs are
never gated, so a missing secret still fails loudly when a person starts the run.
"""

from __future__ import annotations

import re
import subprocess
import sys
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
    r"^(\()?\(github\.event_name != 'schedule' && inputs\.trigger != 'worker'\) \|\| "
    r"vars\.(?P<switch>SCHEDULE_[A-Z]+(?:_[A-Z]+)*) == 'true'(?(1)\) && .+)$"
)
WORKER_GATED = {"air-hourly.yml", "air-update.yml", "osm-scheduled.yml"}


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
    # in a longer condition the whole of it goes in brackets, as for GATE
    gate = "(github.event_name != 'schedule' && inputs.trigger != 'worker') || vars.SCHEDULE_OSM == 'true'"
    assert WORKER_GATE.match(f"({gate}) && always()")
    assert not WORKER_GATE.match(f"{gate} && always()")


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


TRIES = ["download", *(f"download-{n}" for n in range(2, 7))]


def cache_steps(job: dict[Any, Any], action: str) -> list[dict[Any, Any]]:
    return [s for s in job["steps"] if str(s.get("uses", "")).startswith(f"actions/cache/{action}@")]


@pytest.mark.parametrize(("name", "build_job"), [("osm-scheduled.yml", "update"), ("osm-build.yml", "build")])
def test_a_download_geofabrik_refuses_is_tried_again_on_other_machines(name: str, build_job: str) -> None:
    """Geofabrik refuses some GitHub runners and not others, by their address (L-082): a second try on the
    same runner meets the same refusal, so each runs as a job of its own, on a new machine. The build takes
    the extracts from this run's cache and never reaches Geofabrik itself."""
    jobs = load(WORKFLOWS / name)["jobs"]
    assert [job for job in jobs if re.fullmatch(r"download(-.+)?", job)] == TRIES
    first = jobs["download"]
    for index, job_id in enumerate(TRIES):
        job = jobs[job_id]
        # every try does the same; only when it runs differs
        assert {**job, "if": None, "needs": None} == {**first, "if": None, "needs": None}
        condition = " ".join(str(job.get("if", "")).split())
        if index == 0:
            # the weekly build first asks whether there is anything to do
            assert job.get("needs") == ("due" if name == "osm-scheduled.yml" else None)
        elif index == 1:
            # after a refusal and after a download that ran out of time (D-5)
            assert job["needs"] == "download"
            assert condition.endswith("needs.download.outputs.ok != 'true'")
        else:
            assert job["needs"] == TRIES[index - 1]
            assert condition.endswith(f"needs.{TRIES[index - 1]}.outputs.reachable == 'false'")

    # one failed job fails the run, and then the pages are not rebuilt: a try tells its outcome instead
    assert first["outputs"] == {
        "reachable": "${{ steps.reach.outputs.ok }}",
        "ok": "${{ steps.fetch.outcome == 'success' }}",
    }
    downloaded = jobs["downloaded"]
    assert downloaded["needs"] == TRIES
    assert "!cancelled()" in downloaded["if"]  # the tries that were not needed are skipped
    (decision,) = downloaded["steps"]
    assert decision["env"] == {"OK": "${{ contains(needs.*.outputs.ok, 'true') }}"}
    assert "exit 1" in decision["run"]

    build = jobs[build_job]
    assert build["needs"] == "downloaded"
    condition = " ".join(str(build["if"]).split())
    assert "!cancelled()" in condition and "needs.downloaded.result == 'success'" in condition
    assert steps_running(build, DOWNLOAD) == []
    (restore,) = cache_steps(build, "restore")
    assert restore["with"]["key"] == "osm-raw-${{ github.run_id }}"
    assert restore["with"]["fail-on-cache-miss"] is True


@pytest.mark.parametrize("name", ["osm-scheduled.yml", "osm-build.yml"])
def test_a_try_gives_up_early_when_refused_and_keeps_what_it_downloaded(name: str) -> None:
    job = load(WORKFLOWS / name)["jobs"]["download"]
    steps = job["steps"]
    (reach,) = [i for i, step in enumerate(steps) if step.get("id") == "reach"]
    (fetch,) = steps_running(job, DOWNLOAD)
    assert reach < fetch
    assert "curl -4 -fsS" in steps[reach]["run"]
    assert "continue-on-error" not in steps[reach]
    assert steps[fetch]["id"] == "fetch"
    assert steps[fetch]["if"] == "steps.reach.outputs.ok == 'true'"
    assert steps[fetch]["continue-on-error"] is True
    # 4.4 GB took an hour at 1.3 MB/s (D-4) and over three hours at the 0.33-0.5 MB/s of 2026-12-14, when
    # 120 minutes stopped both tries in Italy (D-7); a hosted job may run 6 hours, and no longer
    assert 330 <= job["timeout-minutes"] <= 360
    # D-5 (2026-12-13): a slow download must end as a failed step, not a cancelled job, which skips the next
    # try; so the step has its own limit, with room left in the job to keep what it fetched...
    assert 300 <= steps[fetch]["timeout-minutes"] <= job["timeout-minutes"] - 10
    # ...and the next try starts from what this one finished (the MD5 check skips those countries). A refused
    # try fetched nothing, and must not save that: a cache key is written only once
    (restore,) = cache_steps(job, "restore")
    assert restore["with"]["key"] == "osm-raw-partial-${{ github.run_id }}"
    assert restore["with"]["restore-keys"] == "osm-raw-"
    assert [(s["with"]["key"], s["if"]) for s in cache_steps(job, "save")] == [
        ("osm-raw-${{ github.run_id }}", "steps.fetch.outcome == 'success'"),
        ("osm-raw-partial-${{ github.run_id }}", "steps.fetch.outcome == 'failure'"),
    ]
    # D-6 (2026-12-14): the time limit fails the step but leaves its program running; it was still writing
    # Italy when the partial save read the folder, tar gave up, and nothing was kept. So the download is
    # stopped, and its half file removed, after the download and before that save; the stop never fails.
    (stop,) = steps_running(job, "pkill")
    assert fetch < stop < steps.index(cache_steps(job, "save")[1])
    assert steps[stop]["if"] == "steps.fetch.outcome == 'failure'"
    lines = [line.strip() for line in steps[stop]["run"].splitlines() if line.strip()]
    assert lines[0] == "pkill -TERM -f 'energymap osm download' || true"
    assert "pkill -KILL -f 'energymap osm download' || true" in lines
    assert lines[-1] == "rm -f data/raw/*.part"


def test_a_failed_weekly_update_is_reported_whichever_job_failed() -> None:
    jobs = load(WORKFLOWS / "osm-scheduled.yml")["jobs"]
    report = jobs["report"]
    assert set(report["needs"]) == {"download", "downloaded", "update"}
    condition = " ".join(str(report["if"]).split())
    assert "always()" in condition
    assert "(github.event_name == 'schedule' || inputs.trigger == 'worker')" in condition
    assert "needs.update.result != 'success'" in condition
    assert "needs.download.result != 'skipped'" in condition  # a switched-off schedule is not a failure
    assert steps_running(report, "gh issue create")
    assert report["permissions"] == {"issues": "write"}


def test_the_late_schedule_does_not_repeat_a_build_of_the_same_day() -> None:
    """Two builds on one day would leave the list of the week's changes almost empty: the second is compared
    with the first. GitHub's schedule, hours after the trigger worker, builds only when the map is old."""
    jobs = load(WORKFLOWS / "osm-scheduled.yml")["jobs"]
    (step,) = jobs["due"]["steps"]
    assert jobs["due"]["outputs"] == {"build": f"${{{{ steps.{step['id']}.outputs.build }}}}"}
    lines = [line.strip() for line in step["run"].splitlines()]
    assert lines[0] == "build=true"  # a person and the worker always build, and so does an unreadable pointer
    assert lines[1] == 'if [ "$GITHUB_EVENT_NAME" = "schedule" ]; then'
    assert 'if [ "$hours" -lt 24 ]; then build=false; fi' in lines
    assert "needs.due.outputs.build == 'true'" in jobs["download"]["if"]
    # nothing to do is not a failed download
    assert "needs.download.result != 'skipped'" in jobs["downloaded"]["if"]


@pytest.mark.parametrize(("name", "job"), [("osm-scheduled.yml", "update"), ("osm-build.yml", "build")])
def test_every_build_reads_the_lists_kept_by_hand(name: str, job: str) -> None:
    # a build without one would publish the map without its layer, or with the decisions undone
    steps = load(WORKFLOWS / name)["jobs"][job]
    (index,) = steps_running(steps, "energymap osm build")
    for option, file in (
        ("overrides", "conflation.yaml"),
        ("union-projects", "union_projects.yaml"),
        ("chargers", "chargers.yaml"),
        ("oil-sites", "oil_sites.yaml"),
        ("promises", "promises.yaml"),
    ):
        assert f"--{option} ../overrides/{file}" in steps["steps"][index]["run"]
        assert (ROOT / "overrides" / file).is_file()


def test_the_list_of_possible_doubles_never_fails_a_run() -> None:
    jobs = load(WORKFLOWS / "osm-scheduled.yml")["jobs"]
    # the pages are rebuilt only after a successful run
    assert jobs["doubles"]["continue-on-error"] is True
    assert jobs["doubles"]["permissions"] == {"issues": "write"}
    assert "!cancelled()" in jobs["doubles"]["if"]  # most tries are skipped on a good day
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
    assert '--commit "$code"' in guard["run"] and "--event push" in guard["run"]
    assert '[ -z "$code" ]' in guard["run"]  # an empty --commit would match any run
    assert deploy["steps"].index(guard) < next(
        index for index, step in enumerate(deploy["steps"]) if "wrangler-action" in str(step.get("uses", ""))
    )
    assert deploy["permissions"]["actions"] == "read"


def test_every_step_after_the_deploy_guard_waits_for_its_word() -> None:
    """A step without the condition would go on with code whose tests have not finished."""
    steps = load(WORKFLOWS / "web.yml")["jobs"]["deploy"]["steps"]
    (guard,) = [index for index, step in enumerate(steps) if step.get("id") == "code"]
    assert "passed its own tests" in steps[guard]["name"]
    later = steps[guard + 1 :]
    assert any("wrangler-action" in str(step.get("uses", "")) for step in later)
    for step in later:
        first, *others = str(step.get("if", "")).split(" && ")
        assert first == "(github.event_name != 'workflow_run' || steps.code.outputs.ready == 'true')", step
        assert not any("||" in other or "(" in other for other in others), step


@pytest.mark.skipif(sys.platform == "win32", reason="the runner's bash; on Windows `bash` may be WSL's")
@pytest.mark.parametrize(
    ("tests", "exit_code", "ready"),
    [("passed", 0, True), ("running", 0, False), ("none", 1, False), ("", 1, False)],
)
def test_the_deploy_guard_fails_only_when_no_run_can_prove_the_code(
    tmp_path: Path, tests: str, exit_code: int, ready: bool
) -> None:
    """Data published while the code's own tests run is not a failure: that run deploys the pages itself. The
    guard's own script is run with a stand-in for `gh` that gives the state of the push runs."""
    deploy = load(WORKFLOWS / "web.yml")["jobs"]["deploy"]
    guard = next(step for step in deploy["steps"] if step.get("id") == "code")
    for name, answer in (("gh", tests), ("git", "abc123")):
        stand_in = tmp_path / name
        stand_in.write_text(f"#!/bin/sh\necho '{answer}'\n")
        stand_in.chmod(0o755)
    output = tmp_path / "output"
    output.touch()
    result = subprocess.run(
        ["bash", "-e", "-c", guard["run"]],
        env={
            "PATH": f"{tmp_path}:/usr/bin:/bin",
            "GITHUB_OUTPUT": str(output),
            "GITHUB_REPOSITORY": "o/r",
            "GITHUB_SHA": "def456",
        },
        capture_output=True,
        text=True,
    )
    assert result.returncode == exit_code, result.stdout + result.stderr
    assert ("ready=true" in output.read_text()) is ready
    assert ("::error::" in result.stdout) is (exit_code == 1)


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


def test_the_pages_are_rebuilt_after_every_daily_data_workflow() -> None:
    """The pages are made from the published data at build time. air-update and energy-daily were not on the
    list, so the winters by city and yesterday's generation waited for the first other workflow of the day."""
    after = set(triggers(load(WORKFLOWS / "web.yml"))["workflow_run"]["workflows"])
    # hourly documents are read by the page in the browser, so they need no rebuild
    daily = {"air-update", "energy-daily", "gas-daily", "hep-daily", "prices-daily"}
    assert daily <= after
    names = {load(path)["name"] for path in WORKFLOWS.glob("*.yml")}
    assert after <= names  # a renamed workflow would silently stop starting the build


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
        "osm-scheduled.yml",
    }
    # the ones it tells that it starts them are exactly the ones whose switch gates it
    gated = re.search(r"const GATED = new Set\(\[([^\]]*)\]\)", worker.read_text(encoding="utf-8"))
    assert gated is not None
    assert set(re.findall(r'"([a-z-]+\.yml)"', gated.group(1))) == WORKER_GATED
    for name in named:
        triggers = yaml.safe_load((WORKFLOWS / name).read_text(encoding="utf-8"))[True]
        assert "workflow_dispatch" in triggers, name
