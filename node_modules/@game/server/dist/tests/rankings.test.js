import { conservativeRating } from "../rankings.js";
function assert(cond, msg) {
    if (!cond)
        throw new Error(msg);
}
// Minimal smoke tests without a test runner (node execution).
// Run: node apps/server/dist/tests/rankings.test.js
assert(conservativeRating(25, 8.333) < 25, "conservative rating should be < mu when sigma>0");
assert(conservativeRating(25, 0) === 25, "sigma=0 should make rating == mu");
console.log("rankings.test: ok");
//# sourceMappingURL=rankings.test.js.map