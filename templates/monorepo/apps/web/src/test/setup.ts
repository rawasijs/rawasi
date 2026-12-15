import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import '@/i18n';

// Vitest runs without globals, so Testing Library cannot clean up between tests by itself.
afterEach(() => cleanup());
