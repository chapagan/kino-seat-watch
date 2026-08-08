import assert from "node:assert/strict";
import test from "node:test";
import { parseMoviesFromHtml } from "./movies.js";

const FIXTURE = String.raw`prefix{\"id\":12175,\"name\":\"Одиссея\",\"name_rus\":\"Одиссея\",\"name_origin\":\"The Odyssey\",\"presentation\":\"\"}mid{\"id\":52,\"name\":\"ignored-genre\",\"name_rus\":\"x\",\"name_origin\":\"y\"}{\"id\":12034,\"name\":\"Человек-паук\",\"name_rus\":\"Человек-паук: Новый день\",\"name_origin\":\"Spider-Man\"}suffix`;

test("parseMoviesFromHtml extracts id and prefers name_rus", () => {
  const movies = parseMoviesFromHtml(FIXTURE);
  assert.deepEqual(movies, [
    { id: 12175, name: "Одиссея" },
    { id: 12034, name: "Человек-паук: Новый день" },
  ]);
});

test("parseMoviesFromHtml returns empty for blank html", () => {
  assert.deepEqual(parseMoviesFromHtml(""), []);
});
