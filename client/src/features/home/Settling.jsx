/**
 * A mark, unseen, that the part it stands in for is still loading for the first time. The home page waits for all of
 * them before it shows its body, so nothing jumps under a finger as each part arrives (styles/home.css, HomePage.jsx).
 * `of` is what useAsyncData gives. A reload of what is already shown is not a first load.
 */
export default function Settling({ of }) {
  return of.loading && of.data === null ? <span data-settling hidden /> : null;
}
