"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const checker = require("../src/data/compare.js");

test("parses follower arrays and following wrappers", function () {
  const followers = checker.parseList([
    { string_list_data: [{ value: "Alice", timestamp: 1700000000 }] }
  ], "followers");
  const following = checker.parseList({
    relationships_following: [
      { title: "Bob", string_list_data: [{ href: "https://www.instagram.com/_u/Bob", timestamp: 1710000000 }] }
    ]
  }, "following");
  assert.deepEqual(followers, [{ username: "alice", timestamp: 1700000000000 }]);
  assert.deepEqual(following, [{ username: "bob", timestamp: 1710000000000 }]);
});

test("merges split files case-insensitively and compares unique names", function () {
  const first = checker.parseList([{ value: "Alice" }], "followers");
  const second = checker.parseList([{ value: "ALICE", timestamp: 1700000000 }], "followers");
  const following = checker.parseList([{ value: "alice" }, { value: "bob" }, { value: "BOB" }], "following");
  const result = checker.compare([first, second], [following]);
  assert.equal(result.followers.length, 1);
  assert.equal(result.followers[0].timestamp, 1700000000000);
  assert.equal(result.following.length, 2);
  assert.deepEqual(result.nonfollowers.map(function (item) { return item.username; }), ["bob"]);
});

test("sorts both directions with undated accounts last", function () {
  const list = [
    { username: "unknown", timestamp: null },
    { username: "older", timestamp: 1700000000000 },
    { username: "newer", timestamp: 1710000000000 }
  ];
  const names = function (items) { return items.map(function (item) { return item.username; }); };
  assert.deepEqual(names(checker.orderList(list, "newest")), ["newer", "older", "unknown"]);
  assert.deepEqual(names(checker.orderList(list, "oldest")), ["older", "newer", "unknown"]);
  assert.deepEqual(names(checker.orderList(list, "name")), ["newer", "older", "unknown"]);
  assert.equal(list[0].username, "unknown");
});

test("rejects invalid entries and wrong wrappers", function () {
  assert.throws(function () { checker.parseList({ relationships_following: [] }, "followers"); });
  assert.throws(function () { checker.parseList([{ string_list_data: [] }], "followers"); });
  assert.throws(function () { checker.parseList([{ value: "https://example.com/alice" }], "followers"); });
  assert.deepEqual(checker.parseList([], "followers"), []);
});

test("accepts profile URLs and millisecond timestamps", function () {
  const parsed = checker.parseList([
    { value: "https://instagram.com/Some.User/", timestamp: 1700000000000 },
    { value: "other", timestamp: "invalid" }
  ], "followers");
  assert.deepEqual(parsed, [
    { username: "some.user", timestamp: 1700000000000 },
    { username: "other", timestamp: null }
  ]);
});

test("calculates follow-back rate from unique following accounts", function () {
  const followers = checker.parseList([{ value: "alice" }, { value: "bob" }], "followers");
  const following = checker.parseList([
    { value: "alice" }, { value: "bob" }, { value: "carol" }, { value: "dave" }, { value: "ALICE" }
  ], "following");
  const summary = checker.followBackSummary(checker.compare([followers], [following]));
  assert.deepEqual(summary, { total: 4, mutual: 2, percentage: 50 });
});

test("handles empty following and zero follow-backs", function () {
  assert.deepEqual(checker.followBackSummary(checker.compare([[]], [[]])),
    { total: 0, mutual: 0, percentage: null });
  const following = checker.parseList([{ value: "alice" }], "following");
  assert.deepEqual(checker.followBackSummary(checker.compare([[]], [following])),
    { total: 1, mutual: 0, percentage: 0 });
});

test("imports direct lists without inventing following totals", function () {
  const followers = checker.parseTextList("@Alice\nBob\n");
  const nonfollowers = checker.parseList({ relationships_nonfollowers: [{ value: "Carol" }] }, "nonfollowers");
  const result = checker.importDirect([followers], [nonfollowers]);
  assert.equal(result.followers.length, 2);
  assert.equal(result.nonfollowers[0].username, "carol");
  assert.equal(result.following, null);
  assert.deepEqual(checker.followBackSummary(result), { total: null, mutual: null, percentage: null });
  assert.throws(function () { checker.importDirect([followers], [checker.parseTextList("ALICE")]); }, /both lists/);
  assert.throws(function () { checker.parseTextList("alice\nnot a username"); }, /line 2/);
});

test("looks up exact usernames across imported lists", function () {
  const result = checker.importDirect([checker.parseTextList("Alice")], [checker.parseTextList("Bob")]);
  assert.deepEqual(checker.lookupUsername(result, " @ALICE "), {
    valid: true, username: "alice", follower: true, nonfollower: false
  });
  assert.equal(checker.lookupUsername(result, "bob").nonfollower, true);
  assert.equal(checker.lookupUsername(result, "ali").follower, false);
  assert.equal(checker.lookupUsername(result, "invalid name").valid, false);
  assert.deepEqual(checker.parseList(["@Alice", "Bob"], "nonfollowers"), [
    { username: "alice", timestamp: null }, { username: "bob", timestamp: null }
  ]);
});

test("normalizes usernames for Instagram profile links", function () {
  assert.equal(checker.normalizeUsername(" @Some.User "), "some.user");
  assert.equal(checker.normalizeUsername(".."), null);
  assert.equal(checker.normalizeUsername("alice/path"), null);
  assert.equal(checker.normalizeUsername(""), null);
});
