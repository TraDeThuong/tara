/**
 * Cross-section request to focus a skill category in the Skills HUD (DEC-050):
 * Core Stack chips in the Hero / Skills header call `focus(category)`; the HUD
 * jumps to that category. `nonce` lets the same category be requested twice.
 */
export function useSkillSpotlight() {
  const request = useState<{ category: string; nonce: number } | null>(
    'skills-spotlight-request',
    () => null,
  );

  function focus(category: string) {
    request.value = { category, nonce: (request.value?.nonce ?? 0) + 1 };
  }

  return { request, focus };
}
