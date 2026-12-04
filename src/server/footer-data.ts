"use server";

import { getCurrentUser } from "@/lib/auth";
import { todayDay } from "@/lib/format";
import { listMyBookmarks } from "@/server/bookmarks/queries";
import { listMyDrafts } from "@/server/files/queries";
import { listMyEvents } from "@/server/events/queries";
import { listActivity } from "@/server/projects/queries";
import { listMyTodos } from "@/server/todos/queries";

// What the footer panels show, as plain data. The panels draw it in the browser: a server-rendered panel could not
// use client pieces (the Filter box, the to-do tick) that the page underneath had not loaded.
export async function loadMyTasks() {
  const user = await getCurrentUser();
  return { groups: await listMyTodos(user), today: todayDay() };
}

export async function loadMyEvents() {
  const user = await getCurrentUser();
  const today = todayDay();
  return { rows: await listMyEvents(user, today), today };
}

export async function loadMyBookmarks() {
  const user = await getCurrentUser();
  return { items: await listMyBookmarks(user) };
}

export async function loadMyDrafts() {
  const user = await getCurrentUser();
  return { drafts: await listMyDrafts(user) };
}

export async function loadMyActivity() {
  const user = await getCurrentUser();
  return { items: await listActivity(user, { limit: 100 }) };
}
