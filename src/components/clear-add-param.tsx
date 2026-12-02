"use client";

import { useEffect } from "react";

// The address without ?add=1 (other parameters stay).
export function withoutAdd(path: string, search: string, hash = "") {
  const params = new URLSearchParams(search);
  params.delete("add");
  const rest = params.toString();
  return path + (rest ? `?${rest}` : "") + hash;
}

// A project card's "Add" link opens a tool with ?add=1 so its form is open. Once it is, drop the parameter,
// so a reload or the Back button does not open the form again.
export function ClearAddParam() {
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    window.history.replaceState(null, "", withoutAdd(pathname, search, hash));
  }, []);
  return null;
}
