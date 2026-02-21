# TaskFlow — Advanced To-Do List

A modern, production-ready personal productivity web application built with vanilla HTML, CSS, and JavaScript.

![Dark Theme](https://img.shields.io/badge/theme-dark%20%2F%20light-6366f1) ![No Dependencies](https://img.shields.io/badge/dependencies-zero-22c55e) ![LocalStorage](https://img.shields.io/badge/storage-localStorage-f59e0b)

## ✨ Features

### Core
- ✅ Add, edit, delete tasks
- ✅ Mark tasks as completed
- ✅ Priority levels — Low, Medium, High, Critical (color-coded)
- ✅ Due date & time picker
- ✅ Recurring tasks (daily / weekly / monthly)
- ✅ Categories — Personal, Work, Health, Learning, Finance, Errands
- ✅ Real-time search & filter (by text, priority, status, category)
- ✅ Drag-and-drop task reordering

### Advanced
- 🌙 Dark mode (default) & light mode toggle
- 💾 Full localStorage persistence
- 📊 Statistics dashboard with progress bars
- 📅 Calendar view with task dots
- 🎯 Focus Mode (today / high-priority / critical)
- 🍅 Pomodoro Timer (25/5 min with SVG ring countdown)
- 🔔 Browser notification reminders
- 📤 Export tasks as JSON or CSV
- 🔄 Recurring task auto-generation

### UI/UX
- Glassmorphic design with indigo/purple gradient accents
- Smooth animations (card slide-in, modal scale, toast fade, FAB rotate)
- Fully responsive (mobile sidebar collapses with hamburger)
- Google Fonts (Inter) + Material Icons

## 🚀 Getting Started

No build step required. Just open `index.html` in your browser:

```bash
# Option 1: Direct
open index.html

# Option 2: Local server
npx serve .
```

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Structure | HTML5 |
| Styling | CSS3 (Custom Properties, Grid, Flexbox, Animations) |
| Logic | Vanilla JavaScript (ES6+) |
| Storage | localStorage |
| Fonts | Google Fonts (Inter) |
| Icons | Material Icons Round |

## 📁 Project Structure

```
├── index.html    # Single-page app shell
├── styles.css    # Design system & component styles
└── app.js        # Modular application logic
```

## 📄 License

MIT
