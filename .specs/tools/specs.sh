#!/usr/bin/env bash
# specs.sh — optional helper for the system2specs coordination protocol.
# Pure bash + git + standard Unix tools. Nothing here is required: every command
# is also documented as manual steps in .specs/coordination/protocol.md.
#
# Usage: bash .specs/tools/specs.sh <command> [args]
#   check [--strict]           validate the spec set (⚙ items in agents/plan_validation.md); --strict makes
#                              unfinished required coverage rows a failure (use at gates and in CI)
#   status [--write]           derived status of every task (--write refreshes coordination/task_board.md)
#   next                       list tasks that are ready to claim
#   claim TASK-NNN SESSION     atomically claim a task (pushes claim/TASK-NNN)
#   renew TASK-NNN [HOURS]     extend the lease of your claim (default 4)
#   release TASK-NNN           delete your claim branch (abandon / hand off)
#   scope TASK-NNN [BASE_REF]  verify changed files stay inside the task's INCLUDED scope
#   messages [N]               show the last N lines of every remote agent's message stream
set -u

SPECS="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROOT="$(dirname "$SPECS")"
TASKS="$SPECS/execution/tasks.md"
REMOTE="${SPECS_REMOTE:-origin}"
LEASE_HOURS="${SPECS_LEASE_HOURS:-4}"

die() { echo "error: $*" >&2; exit 2; }
in_git() { git -C "$ROOT" rev-parse --git-dir >/dev/null 2>&1; }
has_remote() { in_git && git -C "$ROOT" remote | grep -qx "$REMOTE"; }

base_ref() {
  if in_git; then
    for r in "$REMOTE/main" main HEAD; do
      git -C "$ROOT" rev-parse --verify -q "$r" >/dev/null && { echo "$r"; return; }
    done
  fi
}

refresh() { has_remote && git -C "$ROOT" fetch -q "$REMOTE" "+refs/heads/*:refs/remotes/$REMOTE/*" 2>/dev/null; return 0; }

# Print a file from a commit or branch without the "<rev>:<path>" object syntax.
# Git Bash on Windows (MSYS) rewrites arguments that contain ':' into Windows paths,
# which turns "origin/main:.specs/x.md" into "origin\main;.specs\x.md" and makes git fail.
# Listing the tree first and reading the blob by SHA keeps every argument colon-free,
# so the same code works on Windows Git Bash, Linux, macOS and CI.
show_file() { # $1 rev, $2 repo-relative path -> content on stdout, non-zero if absent
  local sha
  sha="$(git -C "$ROOT" ls-tree "$1" -- "$2" 2>/dev/null | awk '{print $3}')"
  [ -n "$sha" ] || return 1
  git -C "$ROOT" cat-file -p "$sha"
}

# ---------- task parsing ----------
task_ids() { grep -oE '^### TASK-[0-9]+' "$TASKS" | sed 's/^### //'; }

task_block() { # $1 = id
  awk -v id="$1" '
    $0 ~ "^### "id":" {p=1; print; next}
    p && /^### / {exit}
    p && /^## / {exit}
    p {print}' "$TASKS"
}

task_title() { task_block "$1" | head -1 | sed -E 's/^### TASK-[0-9]+: *//'; }

field() { # $1 id, $2 field name -> text after "**Name:**" (first line)
  task_block "$1" | grep -m1 -E "^\*\*$2:\*\*" | sed -E "s/^\*\*$2:\*\* *//; s/ +$//"
}

# value of a field that may appear inline at line start, e.g. "**Slice:** S-000   **Lane:** x"
inline_field() { task_block "$1" | grep -oE "\*\*$2:\*\* *[^*]*" | head -1 | sed -E "s/^\*\*$2:\*\* *//; s/ +$//"; }

deps() { field "$1" "Depends on" | grep -oE 'TASK-[0-9]+' ; }

included() { # comma-separated INCLUDED patterns, backticks and parentheticals stripped
  task_block "$1" | grep -m1 -E 'INCLUDED:' | sed -E 's/.*INCLUDED:\*{0,2} *//' \
    | sed -E 's/\([^)]*\)//g; s/`//g' | tr ',' '\n' | sed -E 's/^ +| +$//g' | grep -v '^$'
}

# ---------- derived state ----------
is_done() {
  local ref; ref="$(base_ref)"
  if [ -n "$ref" ]; then
    show_file "$ref" ".specs/state/completed/$1.md" >/dev/null
  else
    [ -f "$SPECS/state/completed/$1.md" ]
  fi
}

missing_deps() { # ids of this task's dependencies that are not done on the base ref
  local d
  for d in $(deps "$1"); do is_done "$d" || echo "$d"; done
}

is_claimed() {
  if has_remote; then
    [ -n "$(git -C "$ROOT" ls-remote --heads "$REMOTE" "refs/heads/claim/$1" 2>/dev/null)" ]
  elif in_git; then
    git -C "$ROOT" show-ref --verify -q "refs/heads/claim/$1"
  else
    return 1
  fi
}

task_status() {
  local id="$1" d
  if is_done "$id"; then echo done; return; fi
  if is_claimed "$id"; then echo claimed; return; fi
  for d in $(deps "$id"); do is_done "$d" || { echo blocked; return; }; done
  echo todo
}

# ---------- commands ----------
cmd_status() {
  refresh
  local out="" id st
  out+="| ID | Title | Status | Depends on |\n|---|---|---|---|\n"
  printf '%-10s %-9s %s\n' ID STATUS TITLE
  for id in $(task_ids); do
    st="$(task_status "$id")"
    printf '%-10s %-9s %s\n' "$id" "$st" "$(task_title "$id")"
    out+="| $id | $(task_title "$id") | $st | $(deps "$id" | paste -sd, - | sed 's/,/, /g') |\n"
  done
  # reasons for blocked rows: which dependencies are still not done on the base ref
  for id in $(task_ids); do
    if [ "$(task_status "$id")" = blocked ]; then
      echo "blocked $id: missing $(missing_deps "$id" | paste -sd, - | sed 's/,/, /g')"
    fi
  done
  if [ "${1:-}" = "--write" ]; then
    local f="$SPECS/coordination/task_board.md"
    {
      sed -n '1,/^<!-- BEGIN DERIVED -->/p' "$f" | grep -v '^<!-- BEGIN DERIVED -->$' | sed '/^<!-- BEGIN DERIVED -->/d'
      echo "<!-- BEGIN DERIVED -->"
      echo "_Generated $(date -u +%Y-%m-%dT%H:%M:%SZ) by specs.sh status --write. Do not edit by hand._"
      echo
      printf '%b' "$out"
      echo "<!-- END DERIVED -->"
    } > "$f.tmp" && mv "$f.tmp" "$f"
    echo "wrote $f"
  fi
}

cmd_next() {
  refresh
  local id ready=0
  for id in $(task_ids); do
    if [ "$(task_status "$id")" = todo ]; then
      printf '%s  %s  [%s]\n' "$id" "$(task_title "$id")" "$(field "$id" "Required capabilities")"
      ready=1
    fi
  done
  [ $ready -eq 1 ] || echo "no task is ready to claim"
}

make_commit_with_file() { # $1 parent ref/sha, $2 path in tree, $3 file content file, $4 message
  local idx; idx="$(mktemp)"; rm -f "$idx"
  local blob tree commit
  blob="$(git -C "$ROOT" hash-object -w "$3")" || return 1
  GIT_INDEX_FILE="$idx" git -C "$ROOT" read-tree "$1" || return 1
  GIT_INDEX_FILE="$idx" git -C "$ROOT" update-index --add --cacheinfo "100644,$blob,$2" || return 1
  tree="$(GIT_INDEX_FILE="$idx" git -C "$ROOT" write-tree)" || return 1
  commit="$(git -C "$ROOT" -c user.name="${GIT_AUTHOR_NAME:-specs-agent}" -c user.email="${GIT_AUTHOR_EMAIL:-specs-agent@localhost}" commit-tree "$tree" -p "$1" -m "$4")" || return 1
  rm -f "$idx"
  echo "$commit"
}

utc_plus_hours() { date -u -d "+$1 hours" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v+"$1"H +%Y-%m-%dT%H:%M:%SZ; }

cmd_claim() {
  local id="${1:-}" session="${2:-}"
  [ -n "$id" ] && [ -n "$session" ] || die "usage: claim TASK-NNN SESSION_ID"
  in_git && has_remote || die "claiming needs a git repository with a remote named '$REMOTE'"
  grep -qx "$id" <<<"$(task_ids)" || die "$id not found in execution/tasks.md"
  refresh
  local st; st="$(task_status "$id")"
  case "$st" in
    done) die "$id is already done" ;;
    claimed) echo "COLLISION: $id is already claimed. Pick another task."; return 1 ;;
    blocked) die "$id is blocked: dependencies not done on main ($(missing_deps "$id" | paste -sd, - | sed 's/,/, /g'))" ;;
  esac
  local mode; mode="$(field "$id" "Execution mode")"
  case "$mode" in human_required*|external*) die "$id is not AI-executable (Execution mode: $mode)";; esac

  local f; f="$(mktemp)"
  {
    echo "task: $id"
    echo "session: $session"
    echo "claimed_at: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "lease_expires: $(utc_plus_hours "$LEASE_HOURS")"
    echo "branch: agent/$session"
  } > "$f"
  local commit; commit="$(make_commit_with_file "$(base_ref)" ".specs/coordination/claims/$id.claim.md" "$f" "claim $id by $session")" || die "could not build claim commit"
  rm -f "$f"
  if git -C "$ROOT" push -q "$REMOTE" "$commit:refs/heads/claim/$id" 2>/dev/null; then
    echo "CLAIMED $id as $session. Emit TASK_CLAIMED in your message stream."
  else
    echo "COLLISION: another agent claimed $id first. Pick another task."
    return 1
  fi
}

cmd_renew() {
  local id="${1:-}" hours="${2:-$LEASE_HOURS}"
  [ -n "$id" ] || die "usage: renew TASK-NNN [HOURS]"
  has_remote || die "no remote"
  refresh
  git -C "$ROOT" rev-parse --verify -q "refs/remotes/$REMOTE/claim/$id" >/dev/null || die "no claim for $id"
  local tip="refs/remotes/$REMOTE/claim/$id" f; f="$(mktemp)"
  show_file "$tip" ".specs/coordination/claims/$id.claim.md" | sed -E "s/^lease_expires:.*/lease_expires: $(utc_plus_hours "$hours")/" > "$f" || die "could not read claim file for $id"
  local commit; commit="$(make_commit_with_file "$tip" ".specs/coordination/claims/$id.claim.md" "$f" "renew lease $id")" || die "could not build commit"
  rm -f "$f"
  git -C "$ROOT" push -q "$REMOTE" "$commit:refs/heads/claim/$id" || die "renew rejected (claim moved?)"
  echo "lease for $id extended by $hours h"
}

cmd_release() {
  local id="${1:-}"; [ -n "$id" ] || die "usage: release TASK-NNN"
  has_remote || die "no remote"
  git -C "$ROOT" push -q "$REMOTE" --delete "claim/$id" && echo "released $id (emit TASK_RELEASED or HANDOFF)"
}

match_scope() { # $1 file, $2 pattern
  local f="$1" p="$2"
  p="${p#./}"
  case "$p" in
    *'**') [[ "$f" == "${p%\*\*}"* ]] && return 0 ;;
    */) [[ "$f" == "$p"* ]] && return 0 ;;
    *) [[ "$f" == $p ]] && return 0 ;;
  esac
  return 1
}

cmd_scope() {
  local id="${1:-}" base="${2:-}"
  [ -n "$id" ] || die "usage: scope TASK-NNN [BASE_REF]"
  in_git || die "not a git repository"
  [ -n "$base" ] || base="$(base_ref)"
  local changed; changed="$( { git -C "$ROOT" diff --name-only "$base"...HEAD 2>/dev/null; git -C "$ROOT" status --porcelain -uall | sed -E 's/^.. //; s/.* -> //'; } | sort -u | grep -v '^$')"
  [ -n "$changed" ] || { echo "scope OK: no changes"; return 0; }
  local pats; pats="$(included "$id")"
  [ -n "$pats" ] || die "$id has no INCLUDED scope"
  local bad=0 f ok p
  while IFS= read -r f; do
    ok=0
    case "$f" in
      .specs/coordination/messages/*.messages.md|.specs/coordination/sessions/*.md|".specs/state/completed/$id.md") ok=1 ;;
      pnpm-lock.yaml)
        grep -qE '(^|/)package\.json$|^(applications|packages|e2e)/' <<<"$pats" && ok=1 ;;
    esac
    if [ $ok -eq 0 ]; then
      while IFS= read -r p; do match_scope "$f" "$p" && { ok=1; break; }; done <<<"$pats"
    fi
    [ $ok -eq 1 ] || { echo "OUT OF SCOPE: $f"; bad=1; }
  done <<<"$changed"
  [ $bad -eq 0 ] && echo "scope OK" || return 1
}

cmd_messages() {
  local n="${1:-20}"
  has_remote || die "no remote"
  refresh
  local b
  for b in $(git -C "$ROOT" for-each-ref --format='%(refname:short)' "refs/remotes/$REMOTE/agent/"); do
    local files; files="$(git -C "$ROOT" ls-tree -r --name-only "$b" -- .specs/coordination/messages 2>/dev/null | grep 'messages.md$')"
    for f in $files; do
      echo "=== $b : $f"
      show_file "$b" "$f" | tail -n "$n"
    done
  done
}

# ---------- check ----------
FAILS=0; WARNS=0
fail() { echo "FAIL  $*"; FAILS=$((FAILS+1)); }
warn() { echo "WARN  $*"; WARNS=$((WARNS+1)); }

cmd_check() {
  local id p
  STRICT=0; [ "${1:-}" = "--strict" ] && STRICT=1
  # 1. file map
  local idx="$SPECS/_index.md" row first cell tok dir
  while IFS= read -r row; do
    cell="$(sed -E 's/^\| *([^|]*)\|.*/\1/' <<<"$row")"
    dir=""
    for tok in $(grep -oE '`[^`]+`' <<<"$cell" | tr -d '`'); do
      if [[ "$tok" == */* ]]; then dir="$(dirname "$tok")"; p="$tok"; else p="$dir/$tok"; fi
      [ -e "$SPECS/$p" ] || fail "file map: $p listed in _index.md does not exist"
    done
  done < <(grep -E '^\| *`' "$idx")

  # 2-8. task checks
  local ids; ids="$(task_ids)"
  [ -n "$ids" ] || warn "no tasks found in execution/tasks.md"
  local edges; edges="$(mktemp)"
  for id in $ids; do
    # references
    for tok in $(field "$id" "Spec refs" | grep -oE '`[^`]+`' | tr -d '`'); do
      [[ "$tok" == *'['* || "$tok" == *'*'* ]] && continue
      [[ "$tok" == *.md || "$tok" == */ ]] || continue
      [ -e "$SPECS/$tok" ] || [ -e "$ROOT/$tok" ] || fail "$id: Spec ref '$tok' does not exist"
    done
    # completeness
    local f
    for f in "Governs" "Spec refs" "Depends on" "Verification target" "Execution mode" "Done when" "Complexity"; do
      if [ "$f" = "Complexity" ]; then v="$(inline_field "$id" "$f")"; else v="$(field "$id" "$f")"; fi
      [ -n "$v" ] || fail "$id: missing field '$f'"
    done
    task_block "$id" | grep -q 'Scope boundary' || fail "$id: missing Scope boundary"
    [ -n "$(included "$id")" ] || fail "$id: Scope boundary has no INCLUDED paths"
    # sizing
    [ "$(inline_field "$id" Complexity)" = XL ] && fail "$id: complexity XL — decompose it"
    # dependency edges
    local d
    for d in $(deps "$id"); do
      grep -qx "$d" <<<"$ids" || fail "$id: depends on unknown task $d"
      echo "$d $id" >> "$edges"
    done
    echo "$id $id" >> "$edges"
  done
  # cycles
  if [ -s "$edges" ]; then
    tsort "$edges" >/dev/null 2>"$edges.err" || { grep -q loop "$edges.err" && fail "dependency cycle detected: $(tr '\n' ' ' <"$edges.err")"; }
  fi
  rm -f "$edges" "$edges.err"

  # path overlaps: identical INCLUDED strings must be ordered.
  # The lists are cached once per task: recomputing them per pair spawns thousands of
  # subshells, which takes minutes under Git Bash on Windows.
  local a b cache; cache="$(mktemp -d)"
  for a in $ids; do included "$a" | sort | paste -sd, - > "$cache/$a"; done
  for a in $ids; do for b in $ids; do
    [[ "$a" < "$b" ]] || continue
    cmp -s "$cache/$a" "$cache/$b" || continue
    reaches "$a" "$b" || reaches "$b" "$a" || fail "$a and $b have identical INCLUDED scope but no ordering"
  done; done
  rm -rf "$cache"

  # story coverage (warning)
  if [ -f "$SPECS/domain/user_stories.md" ]; then
    for p in $(grep -oE '^### US-[0-9]+' "$SPECS/domain/user_stories.md" | sed 's/### //'); do
      grep -E '^\*\*Governs:\*\*' "$TASKS" | grep -q "$p" || warn "story $p is not governed by any task"
    done
  fi

  # evidence files match tasks
  for p in "$SPECS"/state/completed/TASK-*.md; do
    [ -e "$p" ] || continue
    id="$(basename "$p" .md)"
    grep -qx "$id" <<<"$ids" || fail "evidence file for unknown task $id"
  done

  # coverage tables
  coverage_check

  # placeholders (informational)
  local ph; ph="$(grep -rl 'updated: YYYY-MM-DD' "$SPECS" 2>/dev/null | wc -l | tr -d ' ')"
  echo "info  $ph spec files still carry the template date placeholder"

  echo "check complete (profile: $(project_profile)$([ "$STRICT" = 1 ] && echo ", strict")): $FAILS failure(s), $WARNS warning(s)"
  [ $FAILS -eq 0 ]
}


# ---------- coverage tables ----------
project_profile() {
  [ -n "${SPECS_PROFILE:-}" ] && { echo "$SPECS_PROFILE"; return; }
  local l; l="$(grep -i -m1 'profile:' "$SPECS/state/current_state.md" 2>/dev/null | sed 's/<!--.*-->//')"
  case "$l" in *Light*) echo Light;; *Deep*) echo Deep;; *Standard*) echo Standard;; *) echo Standard;; esac
}

# print the body of the section whose heading slug is $2 in file $1 (fenced code ignored for headings)
section_body() {
  awk -v want="$2" '
    function slug(s){ s=tolower(s); gsub(/[^a-z0-9 -]/,"",s); gsub(/ /,"-",s); return s }
    /^```/ { if (on) print; fence = !fence; next }
    !fence && /^#+ / {
      match($0,/^#+/); lvl=RLENGTH; t=$0; sub(/^#+ +/,"",t)
      if (on && lvl<=curlvl) exit
      if (!on && slug(t)==want) { on=1; curlvl=lvl; next }
    }
    on { print }
  ' "$1"
}

coverage_check() {
  local prof; prof="$(project_profile)"; local col
  case "$prof" in Light) col=3;; Standard) col=4;; Deep) col=5;; esac
  local f row id st where mk why target anchor body
  local files; files="$(grep -rl '<!-- coverage:start -->' "$SPECS" --include='*.md' 2>/dev/null | grep -v '/guides/')"
  for f in $files; do
    local rel="${f#$SPECS/}"
    while IFS= read -r row; do
      IFS='|' read -r _ id _ l s d st where _ <<<"$row"
      id="$(echo "$id" | xargs)"; st="$(echo "$st" | xargs)"; where="$(echo "$where" | sed -E 's/^ +| +$//g')"
      [ -n "$id" ] || continue
      case "$col" in 3) mk="$(echo "$l" | xargs)";; 4) mk="$(echo "$s" | xargs)";; 5) mk="$(echo "$d" | xargs)";; esac
      case "$st" in
        todo)
          if [ "$mk" = "●" ]; then
            if [ "$STRICT" = 1 ]; then fail "$rel $id is required for the $prof profile but still todo"
            else warn "$rel $id is required for the $prof profile but still todo"; fi
          fi ;;
        n/a)
          [ "${#where}" -ge 10 ] || fail "$rel $id is n/a without a reason (give at least a short sentence)" ;;
        done)
          where="$(echo "$where" | tr -d '`')"
          if [[ "$where" == \#* ]]; then target="$f"; anchor="${where#\#}"
          else target="$SPECS/${where%%#*}"; anchor="${where#*#}"; fi
          if [ ! -f "$target" ]; then fail "$rel $id points to missing file ${where%%#*}"; continue; fi
          body="$(section_body "$target" "$anchor")"
          if [ -z "$(echo "$body" | grep -v '^[[:space:]]*$' | grep -v '^<!--')" ]; then
            fail "$rel $id: section '$anchor' is missing or empty"
          elif echo "$body" | grep -qE '\[e\.g\.|TODO|\[[A-Z][A-Za-z /-]*\]'; then
            fail "$rel $id: section '$anchor' still contains template placeholders"
          fi ;;
        *) fail "$rel $id has unknown status '$st' (use todo, done or n/a)" ;;
      esac
    done < <(awk '/<!-- coverage:start -->/{on=1;next} /<!-- coverage:end -->/{on=0} on && /^\| *[A-Z]+-[0-9]+/' "$f")
  done
}

reaches() { # true if $1 (transitively) depends on $2
  local cur="$1" target="$2" d seen=" " stack="$1"
  while [ -n "$stack" ]; do
    cur="${stack%% *}"; [ "$stack" = "$cur" ] && stack="" || stack="${stack#* }"
    for d in $(deps "$cur"); do
      [ "$d" = "$target" ] && return 0
      [[ "$seen" == *" $d "* ]] || { seen+="$d "; stack="${stack:+$stack }$d"; }
    done
  done
  return 1
}

case "${1:-}" in
  check) shift; cmd_check "$@" ;;
  status) shift; cmd_status "$@" ;;
  next) shift; cmd_next "$@" ;;
  claim) shift; cmd_claim "$@" ;;
  renew) shift; cmd_renew "$@" ;;
  release) shift; cmd_release "$@" ;;
  scope) shift; cmd_scope "$@" ;;
  messages) shift; cmd_messages "$@" ;;
  *) sed -n '2,17p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; [ -z "${1:-}" ] || exit 2 ;;
esac
