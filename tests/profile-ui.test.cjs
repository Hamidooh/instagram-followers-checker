"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const checker = require("../src/data/compare.js");

function createPage() {
  const html = fs.readFileSync("index.html", "utf8");
  const nodes = new Map();
  class Element {
    constructor() {
      this.value = "";
      this.textContent = "";
      this.hidden = false;
      this.files = [];
      this.dataset = {};
      this.style = { setProperty: function () {} };
      this.listeners = {};
    }
    addEventListener(type, handler) { this.listeners[type] = handler; }
    setAttribute() {}
    removeAttribute(name) { delete this[name]; }
    replaceChildren() {}
    append() {}
    reset() {}
    focus() { this.focused = true; }
    scrollIntoView() { this.scrolled = true; }
    dispatch(type) {
      return this.listeners[type]({ preventDefault: function () {} });
    }
  }
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) nodes.set(match[1], new Element());
  const document = {
    getElementById: function (id) {
      assert.ok(nodes.has(id), "Missing element " + id);
      return nodes.get(id);
    },
    createElement: function () { return new Element(); },
    createDocumentFragment: function () { return new Element(); }
  };
  nodes.get("import-mode").value = "compare";
  nodes.get("order").value = "newest";
  const code = fs.readFileSync("src/scripts/app.js", "utf8");
  vm.runInNewContext(code, { document: document, FollowerCompare: checker, URL: URL });
  return nodes;
}

test("search renders a profile and remembers locally edited details for the session", function () {
  const page = createPage();
  page.get("lookup-name").value = "@Alice";
  page.get("lookup-form").dispatch("submit");
  assert.equal(page.get("profile-username").textContent, "@alice");
  assert.equal(page.get("profile-link").href, "https://www.instagram.com/alice/");
  assert.equal(page.get("profile-followers").textContent, "—");
  page.get("edit-name").value = "Alice";
  page.get("edit-followers").value = "1234";
  page.get("profile-edit-form").dispatch("submit");
  assert.equal(page.get("profile-display-name").textContent, "Alice");
  assert.equal(page.get("profile-followers").textContent, (1234).toLocaleString());
  page.get("lookup-name").value = "bob";
  page.get("lookup-form").dispatch("submit");
  assert.equal(page.get("profile-followers").textContent, "—");
  page.get("lookup-name").value = "alice";
  page.get("lookup-form").dispatch("submit");
  assert.equal(page.get("profile-display-name").textContent, "Alice");
});

test("profile relationship reflects imported sample lists", function () {
  const page = createPage();
  page.get("demo").dispatch("click");
  page.get("lookup-name").value = "sample_amber";
  page.get("lookup-form").dispatch("submit");
  assert.equal(page.get("profile-match").textContent, "In your followers list.");
  page.get("lookup-name").value = "sample_dune";
  page.get("lookup-form").dispatch("submit");
  assert.equal(page.get("profile-match").textContent, "In your non-followers list.");
});

test("overview cards open lists or guide users to import", function () {
  const page = createPage();
  page.get("card-followers").dispatch("click");
  assert.equal(page.get("import-panel").scrolled, true);
  page.get("demo").dispatch("click");
  page.get("card-following").dispatch("click");
  assert.equal(page.get("accounts-panel").scrolled, true);
  assert.equal(page.get("show-following").focused, true);
  assert.match(page.get("list-status").textContent, /4 matching accounts/);
});

test("profile tiles open the relevant local editor", function () {
  const page = createPage();
  page.get("lookup-name").value = "alice";
  page.get("lookup-form").dispatch("submit");
  page.get("edit-tile-followers").dispatch("click");
  assert.equal(page.get("profile-editor").open, true);
  assert.equal(page.get("edit-followers").focused, true);
  page.get("edit-avatar").dispatch("click");
  assert.equal(page.get("edit-photo").focused, true);
});
