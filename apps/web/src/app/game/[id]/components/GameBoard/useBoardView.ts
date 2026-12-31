import { useEffect, useState } from 'react';

const FACE_KEY = 'sequence-board-faces';

/** This device's view of the board. It never changes positions or moves. */
export function useBoardView() {
  const [largeFaces, setLargeFaces] = useState(false);
  // Turn the board like a physical one to see it from another seat.
  const [rotation, setRotation] = useState(0);
  useEffect(() => {
    try {
      setLargeFaces(window.localStorage.getItem(FACE_KEY) === 'large');
    } catch {
      // A browser can deny storage. The control still works for this game.
    }
  }, []);

  return {
    largeFaces,
    rotation,
    chooseFaces(large: boolean) {
      setLargeFaces(large);
      try {
        window.localStorage.setItem(FACE_KEY, large ? 'large' : 'full');
      } catch {
        // Keep the in-memory selection.
      }
    },
    rotate: () => setRotation((current) => (current + 90) % 360),
  };
}
