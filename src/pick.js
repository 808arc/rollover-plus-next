// A searchable list to pick one thing from.
import { SuggestModal } from "obsidian";

// items: [{text, …}]; create(query) may offer one more. Resolves to the chosen item, or null.
export function pick(app, items, placeholder, create = () => null) {
  return new Promise((resolve) => {
    class Picker extends SuggestModal { // defined here: the base class exists only inside Obsidian
      getSuggestions(query) {
        const q = query.trim().toLowerCase();
        return [...items.filter((i) => i.text.toLowerCase().includes(q)), create(q)].filter(Boolean);
      }
      renderSuggestion(item, el) { el.setText(item.text); }
      onChooseSuggestion(item) { resolve(item); }
      onClose() { window.setTimeout(() => resolve(null), 0); } // Obsidian closes before it reports the choice
    }
    const modal = new Picker(app);
    modal.setPlaceholder(placeholder);
    modal.open();
  });
}
