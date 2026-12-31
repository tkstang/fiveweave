import type { PendingChoiceView } from '@sequence/client-state';
import type { Position } from '@sequence/game-logic';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  initialChoiceSelection,
  SequenceChoice,
  toggleChoiceCell,
} from './SequenceChoice.tsx';

const pendingChoice: PendingChoiceView = {
  seat: 0,
  placed: '1AC' as Position,
  cells: ['1AC', '18H', '12S', '19H', '13S', '1TH'] as Position[],
  additionalRuns: [['1AC', '17D', '24S', '2TH', '2QS', '25H'] as Position[]],
};

function Harness({ onConfirm }: { onConfirm: (cells: Position[]) => void }) {
  const [selectedCells, setSelectedCells] = useState(
    initialChoiceSelection(pendingChoice),
  );
  return (
    <SequenceChoice
      pendingChoice={pendingChoice}
      selectedCells={selectedCells}
      isActor
      actorName="Host"
      onToggleCell={(cell) =>
        setSelectedCells((current) =>
          toggleChoiceCell(current, cell, pendingChoice),
        )
      }
      onConfirm={onConfirm}
    />
  );
}

describe('<SequenceChoice>', () => {
  it('pins the placed cell and caps selection at five cells', () => {
    let selected = initialChoiceSelection(pendingChoice);

    selected = toggleChoiceCell(selected, '1AC' as Position, pendingChoice);
    expect(selected).toEqual(['1AC']);

    for (const cell of pendingChoice.cells.slice(1)) {
      selected = toggleChoiceCell(selected, cell, pendingChoice);
    }
    expect(selected).toEqual(['1AC', '18H', '12S', '19H', '13S']);
  });

  it('confirms exactly five selected cells for the actor', async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);

    expect(screen.getByRole('button', { name: /confirm/i })).toBeDisabled();
    const pinned = screen.getByRole('button', {
      name: /ace of clubs, space 1 of 6, placed chip/i,
    });
    expect(pinned).toHaveTextContent('A♣');
    expect(pinned).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: /10 of hearts/i }),
    ).toHaveTextContent('10♥');
    for (const name of [
      /8 of hearts/i,
      /2 of spades/i,
      /9 of hearts/i,
      /3 of spades/i,
    ]) {
      await userEvent.click(screen.getByRole('button', { name }));
    }
    expect(
      screen.getByText(
        '5/5 · Another choice may follow once this line is locked.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /confirm/i }));

    expect(onConfirm).toHaveBeenCalledWith(['1AC', '18H', '12S', '19H', '13S']);
  });

  it('distinguishes the two wild corners of a full row', async () => {
    const onToggleCell = vi.fn();
    render(
      <SequenceChoice
        pendingChoice={{
          seat: 0,
          cells: [
            '1WW',
            '1AH',
            '17S',
            '12H',
            '18S',
            '1TD',
            '14C',
            '1QD',
            '15C',
            '2WW',
          ],
        }}
        selectedCells={[]}
        isActor
        actorName="Host"
        onToggleCell={onToggleCell}
        onConfirm={vi.fn()}
      />,
    );
    const first = screen.getByRole('button', {
      name: /wild corner, space 1 of 10/i,
    });
    const last = screen.getByRole('button', {
      name: /wild corner, space 10 of 10/i,
    });
    expect(first).toHaveTextContent('★');
    expect(first.textContent).not.toBe(last.textContent);
    await userEvent.click(last);
    expect(onToggleCell).toHaveBeenCalledWith('2WW');
  });

  it('shows non-actors a waiting state without a confirm action', () => {
    render(
      <SequenceChoice
        pendingChoice={pendingChoice}
        selectedCells={[]}
        isActor={false}
        actorName="Guest"
        onToggleCell={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByText('Guest choosing')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /confirm/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /ace of clubs/i }),
    ).toBeDisabled();
  });
});
