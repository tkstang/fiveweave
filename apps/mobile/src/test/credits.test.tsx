import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fireEvent, render } from '@testing-library/react-native';

import Credits from '../app/credits.tsx';

jest.mock('expo-router', () => ({ router: {} }));

it('opens both complete license texts locally and returns to the credits', async () => {
  const screen = await render(<Credits />);
  for (const [file, name] of [
    ['lgpl', 'GNU Lesser General Public License v3'],
    ['gpl', 'GNU General Public License v3'],
  ] as const) {
    await fireEvent.press(screen.getByRole('link', { name }));
    const text = readFileSync(
      join(__dirname, '../../../web/public/cards', `${file}-3.0.txt`),
      'utf8',
    );
    const paragraphs = screen.getAllByTestId(/^credits\.paragraph\./);
    expect(paragraphs.length).toBeGreaterThan(1);
    expect(paragraphs.map((node) => node.props.children).join('\n\n')).toBe(
      text,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('header', { name: 'Credits' })).toBeTruthy();
  }
});
