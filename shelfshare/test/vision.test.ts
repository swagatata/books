import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mockProvider } from "@/lib/vision/providers/mock";
import { FIXTURE_BOOKS } from "@/lib/vision/fixtures";

describe("mock vision provider", () => {
  test("is deterministic for identical bytes", async () => {
    const bytes = Buffer.from("a shelf photo, definitely");
    const first = await mockProvider.recognize(bytes, "image/jpeg");
    const second = await mockProvider.recognize(bytes, "image/jpeg");
    assert.deepEqual(first, second);
  });

  test("differs for different photos", async () => {
    const a = await mockProvider.recognize(Buffer.from("photo one"), "image/jpeg");
    const b = await mockProvider.recognize(Buffer.from("photo two"), "image/jpeg");
    assert.notDeepEqual(a, b);
  });

  test("only ever returns real fixture titles", async () => {
    const detected = await mockProvider.recognize(Buffer.from("shelf 123"), "image/jpeg");
    const knownTitles = new Set(FIXTURE_BOOKS.map((b) => b.title));
    for (const book of detected) {
      assert.ok(knownTitles.has(book.title), `unexpected title: ${book.title}`);
    }
  });

  test("returns a plausible book count with no duplicates", async () => {
    const detected = await mockProvider.recognize(Buffer.from("shelf abc"), "image/jpeg");
    assert.ok(detected.length >= 6 && detected.length <= 12, `count out of range: ${detected.length}`);
    const titles = detected.map((b) => b.title);
    assert.equal(new Set(titles).size, titles.length, "duplicate titles in one scan");
  });

  test("spineOrder is sequential and confidences are valid probabilities", async () => {
    const detected = await mockProvider.recognize(Buffer.from("shelf xyz"), "image/jpeg");
    detected.forEach((book, i) => {
      assert.equal(book.spineOrder, i);
      assert.ok(book.confidence >= 0 && book.confidence <= 1);
      assert.ok(book.coverHue >= 0 && book.coverHue < 360);
    });
  });

  test("produces at least one low-confidence detection across a sample of photos", async () => {
    // Not every single photo is guaranteed to include one (~20% chance per
    // book), so sample several photos rather than asserting on just one.
    let sawLowConfidence = false;
    for (let i = 0; i < 20 && !sawLowConfidence; i++) {
      const detected = await mockProvider.recognize(Buffer.from(`sample-${i}`), "image/jpeg");
      if (detected.some((b) => b.confidence < 0.7)) sawLowConfidence = true;
    }
    assert.ok(sawLowConfidence, "expected at least one low-confidence detection across 20 sampled photos");
  });
});
