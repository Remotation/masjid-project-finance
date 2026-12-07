import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clampPage, likePattern, pageCount, pageOffset, parsePage, searchTerm } from "../lib/paging";

describe("list paging", () => {
  it("counts pages and clamps a request past the end", () => {
    assert.equal(pageCount(0), 1);
    assert.equal(pageCount(50), 1);
    assert.equal(pageCount(51), 2);
    assert.equal(pageCount(50_001), 1001);
    assert.equal(clampPage(80, 50_001), 80);
    assert.equal(clampPage(9_999, 120), 3);
    assert.equal(pageOffset(3), 100);
  });

  it("ignores a bad page and trims search text", () => {
    assert.equal(parsePage("0"), 1);
    assert.equal(parsePage("4"), 4);
    assert.equal(parsePage("nope"), 1);
    assert.equal(searchTerm("  marble  "), "marble");
    assert.equal(likePattern("100%_a"), "%100\\%\\_a%");
  });
});
