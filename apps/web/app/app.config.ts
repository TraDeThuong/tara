export default defineAppConfig({
  ui: {
    // Semantic colours aligned with the design tokens in `assets/css/main.css`:
    // primary ↔ --accent-primary (sky), secondary ↔ --accent-secondary (indigo),
    // success ↔ --status-success (emerald), warning ↔ --status-warning (amber),
    // error ↔ --status-danger (red).
    colors: {
      primary: 'sky',
      secondary: 'indigo',
      success: 'emerald',
      warning: 'amber',
      error: 'red',
      neutral: 'slate',
    },
  },
});
