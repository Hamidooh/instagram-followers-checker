"use strict";

(function (root) {
  const usernamePattern = /^[a-zA-Z0-9._]{1,30}$/;

  function usernameFrom(value) {
    if (typeof value !== "string") return null;
    let name = value.trim();
    if (/^https?:\/\//i.test(name)) {
      try {
        const url = new URL(name);
        if (!["instagram.com", "www.instagram.com"].includes(url.hostname.toLowerCase())) return null;
        const parts = url.pathname.split("/").filter(Boolean);
        if (parts.length === 2 && parts[0] === "_u") name = parts[1];
        else if (parts.length === 1) name = parts[0];
        else return null;
      } catch { return null; }
    }
    return usernamePattern.test(name) ? name.toLowerCase() : null;
  }

  function timestampFrom(value) {
    if (typeof value !== "number" && typeof value !== "string") return null;
    if (typeof value === "string" && !/^\d+(\.\d+)?$/.test(value.trim())) return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return null;
    const milliseconds = number < 1e12 ? number * 1000 : number;
    return milliseconds <= 8640000000000000 ? milliseconds : null;
  }

  function parseList(json, role) {
    if (!["followers", "following", "nonfollowers"].includes(role)) throw new Error("Unknown list type.");
    let records = json;
    if (!Array.isArray(records) && records && typeof records === "object") {
      const key = "relationships_" + role;
      records = records[key];
    }
    if (!Array.isArray(records)) throw new Error("Expected a " + role + " JSON list.");

    return records.map(function (record, index) {
      if (typeof record === "string") {
        const username = usernameFrom(record.trim().replace(/^@/, ""));
        if (!username) throw new Error("No valid username at position " + (index + 1) + ".");
        return { username: username, timestamp: null };
      }
      if (!record || typeof record !== "object" || Array.isArray(record)) {
        throw new Error("Invalid entry at position " + (index + 1) + ".");
      }
      const details = Array.isArray(record.string_list_data) ? record.string_list_data[0] : record;
      if (!details || typeof details !== "object") throw new Error("Invalid entry at position " + (index + 1) + ".");
      const username = usernameFrom(details.value) || usernameFrom(details.username) ||
        usernameFrom(details.href) || usernameFrom(record.title);
      if (!username) throw new Error("No valid username at position " + (index + 1) + ".");
      return { username: username, timestamp: timestampFrom(details.timestamp) };
    });
  }

  function parseTextList(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
    const entries = [];
    lines.forEach(function (line, index) {
      const value = line.trim();
      if (!value) return;
      const username = usernameFrom(value.replace(/^@/, ""));
      if (!username) throw new Error("Invalid username on line " + (index + 1) + ".");
      entries.push({ username: username, timestamp: null });
    });
    return entries;
  }

  function mergeLists(lists) {
    const byName = new Map();
    for (const list of lists) {
      for (const item of list) {
        const previous = byName.get(item.username);
        if (!previous || (item.timestamp !== null && (previous.timestamp === null || item.timestamp > previous.timestamp))) {
          byName.set(item.username, item);
        }
      }
    }
    return Array.from(byName.values());
  }

  function compare(followerLists, followingLists) {
    const followers = mergeLists(followerLists);
    const following = mergeLists(followingLists);
    const followerNames = new Set(followers.map(function (item) { return item.username; }));
    const nonfollowers = following.filter(function (item) { return !followerNames.has(item.username); });
    return { followers: followers, following: following, nonfollowers: nonfollowers };
  }

  function importDirect(followerLists, nonfollowerLists) {
    const followers = mergeLists(followerLists);
    const nonfollowers = mergeLists(nonfollowerLists);
    const followerNames = new Set(followers.map(function (item) { return item.username; }));
    if (nonfollowers.some(function (item) { return followerNames.has(item.username); })) {
      throw new Error("An account appears in both lists. Remove overlaps or compare followers and following instead.");
    }
    return { followers: followers, following: null, nonfollowers: nonfollowers };
  }

  function normalizeUsername(input) {
    const name = typeof input === "string" ? input.trim().replace(/^@/, "").toLowerCase() : "";
    return usernamePattern.test(name) && name !== "." && name !== ".." ? name : null;
  }

  function lookupUsername(result, input) {
    const name = normalizeUsername(input);
    if (!name) return { valid: false };
    return {
      valid: true,
      username: name,
      follower: result.followers.some(function (item) { return item.username === name; }),
      nonfollower: result.nonfollowers.some(function (item) { return item.username === name; })
    };
  }

  function orderList(list, order) {
    return list.slice().sort(function (a, b) {
      const byName = a.username.localeCompare(b.username, "en");
      if (order === "name") return byName;
      if (a.timestamp === null && b.timestamp === null) return byName;
      if (a.timestamp === null) return 1;
      if (b.timestamp === null) return -1;
      return (order === "oldest" ? a.timestamp - b.timestamp : b.timestamp - a.timestamp) || byName;
    });
  }

  function followBackSummary(result) {
    if (!result.following) return { total: null, mutual: null, percentage: null };
    const total = result.following.length;
    const mutual = total - result.nonfollowers.length;
    const percentage = total ? (mutual / total) * 100 : null;
    return { total: total, mutual: mutual, percentage: percentage };
  }

  const api = {
    parseList: parseList, parseTextList: parseTextList, compare: compare,
    importDirect: importDirect, normalizeUsername: normalizeUsername, lookupUsername: lookupUsername,
    orderList: orderList, followBackSummary: followBackSummary
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FollowerCompare = api;
})(globalThis);
