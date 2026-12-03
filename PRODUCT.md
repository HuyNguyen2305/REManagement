# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A lighting-design company of about five people (one company, no guests or clients in v1). They run design projects together every day: share drawings and images, assign work, post updates, plan dates. Admins see every project; members see the projects they belong to. The UI is in English, but project content is often Vietnamese, so every screen must handle Vietnamese text and long, unbroken names.

## Product Purpose

REManagement is a Basecamp-inspired project manager with its own name and look. Each project is a blank page the team builds up from tools: Files, To-dos, Message board, Calendar, Chat, Card Table, Roadmap (objectives, key results, timeline) and Check-ins. Every create, complete, comment or upload is written to an Activity feed. Success: the team uses it daily instead of scattered chat and folders.

## Positioning

Layout and behaviour follow Basecamp (project home with live tool cards, one toolbar row per tool, rows with avatar, title and meta). Colour and type come from the REM Studio site (rem-design.co): flat light ground, navy ink, royal-blue accent, dot-matrix titles for fixed English headings, mono type for content. It is not a copy of Basecamp's branding, art or wording.

## Constraints

- Free to run (Supabase, Vercel free plans); files go to Supabase Storage on signed upload links.
- Light mode only. Sign-in is email and password; no open sign-up.
- Every server action checks project membership; every create, complete, comment or upload writes an Activity row.
- Dates and times are shown in Vietnam time.

## Open decisions

- Whether the redesign keeps the REM Studio look unchanged or refines it (proposed: keep the identity, redesign layout, hierarchy and density).
