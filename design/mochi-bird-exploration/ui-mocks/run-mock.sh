set -e
export OUT="$(cygpath -m "$1")/shots"
cp src/ui/components/Buddy.tsx Buddy.orig; cp src/entrypoints/content/BuddyView.tsx View.orig; cp src/entrypoints/content/buddy.css css.orig
trap 'cp Buddy.orig src/ui/components/Buddy.tsx; cp View.orig src/entrypoints/content/BuddyView.tsx; cp css.orig src/entrypoints/content/buddy.css' EXIT
for st in current soft6b scribble; do
 if [ $st != current ]; then
  node gen-art.cjs "$(cygpath -m "$1")/design/sketched-bird-exploration" $st
  cat > src/ui/components/Buddy.tsx <<'X'
import type { BuddyAnimationState } from "@/shared/types";
import { bird, face as faces } from "./art";
import "./Buddy.css";
export function Buddy({ state, face, onClick }: { state: BuddyAnimationState; face?: boolean; onClick?: () => void }) {
  return (
    <div className={"plover-buddy" + (face ? " is-face" : "")} onClick={onClick} role="img" aria-label={"Plover is " + state}>
      <img src={(face ? faces : bird)[state]} alt="" draggable={false} style={{ display: "block", width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none" }} />
    </div>
  );
}
X
  sed 's#<Buddy state={snap.buddyState} />#<Buddy face state={snap.buddyState} />#' View.orig > src/entrypoints/content/BuddyView.tsx
  (cat css.orig; echo '.plover-player .plover-player-face .plover-buddy.is-face{width:100%;height:100%;margin:0}') > src/entrypoints/content/buddy.css
 fi
 cp BuddyCss.orig src/ui/components/Buddy.css
 if [ $st != current ]; then cat >> src/ui/components/Buddy.css <<'X'
.plover-buddy:not(.is-face) img { --h: light-dark(transparent, #f3eee1); filter: drop-shadow(0 0 1px var(--h)) drop-shadow(0 0 1px var(--h)) drop-shadow(0 0 1px var(--h)) drop-shadow(0 0 1px var(--h)); }
.plover-buddy-large .plover-buddy.plover-buddy { width: 168px; margin: -24px 0 -8px; }
.plover-surface-buddy .plover-buddy-large .plover-buddy.plover-buddy { width: 110px; }
.plover-timer > .plover-buddy-small .plover-buddy.plover-buddy { width: 76px; margin: -10px -8px 0 0; }
.blocked > .plover-buddy.plover-buddy { --plover-buddy-w: 190px; --plover-buddy-h: 207px; margin-top: -50px; }
X
 fi
 pnpm build 2>&1 | tail -3
 STYLE=$st pnpm exec playwright test zz-mock --reporter=line 2>&1 | tail -25
done
