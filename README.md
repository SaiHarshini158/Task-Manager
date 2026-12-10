# TaskFlow — Task Manager Application

A full-stack task manager built with **React**, **TypeScript**, **Vite**, **Express**, and **SQLite** (`node:sqlite`).

## Features

- **Smart Views & Custom Projects**: Filter by *All Tasks*, *Today*, *Upcoming (7d)*, *High Priority*, *Completed*, or custom color-coded projects.
- **List & Kanban Board Views**: Switch seamlessly between a sortable list view and a 3-column Kanban board (*To Do*, *In Progress*, *Done*) with drag-and-drop and one-click status moves.
- **Rich Task Details**: Priorities (`low`, `medium`, `high`, `urgent`), due dates with quick shortcuts, notes/descriptions, tags, and interactive subtasks checklists.
- **Productivity Shortcuts**:
  - `N`: Focus quick-add bar
  - `/` or `Ctrl+K`: Focus search
  - `Esc`: Close detail modal
  - Light / Dark theme toggle
  - Undo notification on task deletion
- **Persistent SQLite Storage**: Tasks, subtasks, and projects are persisted locally in `data/tasks.db`.

## Running Locally

```bash
# Development (runs API with watch + Vite dev server)
npm run dev

# Production build & start (serves API + built frontend on http://localhost:3001)
npm run build
npm start

# Run backend API tests & TypeScript typecheck
npm test
npm run typecheck
```
