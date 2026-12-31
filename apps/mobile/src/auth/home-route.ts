import { createContext } from 'react';

// The root stack exposes only one of these destinations at a time.
// Public routes can open directly, with no previous screen to pop.
export const HomeRoute = createContext<'/' | '/login'>('/');
