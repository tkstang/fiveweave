import type { SnapshotPlayer } from '@sequence/client-state';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../components/Button.tsx';
import { testId } from '../test/test-ids.ts';
import { useTheme } from '../theme/use-theme.ts';
import { ToolButton } from './ToolButton.tsx';

type PendingAction = 'save' | 'concede' | null;

export interface LifecycleMutationInput {
  gameId: string;
  version: number;
}

export interface ActiveGameControlsProps {
  rotateButton?: ReactNode;
  gameId: string;
  isPending?: boolean;
  local: boolean;
  onConcede: (input: LifecycleMutationInput) => void;
  onSaveAndExit: (input: LifecycleMutationInput) => void;
  players: readonly SnapshotPlayer[];
  version: number;
}

function containsGuest(players: readonly SnapshotPlayer[]): boolean {
  return players.some((player) => player.isGuest);
}

export function ActiveGameControls({
  rotateButton,
  gameId,
  isPending = false,
  local,
  onConcede,
  onSaveAndExit,
  players,
  version,
}: ActiveGameControlsProps) {
  const { colors } = useTheme();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const canSaveAndExit = local || !containsGuest(players);
  const mutationInput = { gameId, version };

  function confirmSaveAndExit() {
    setPendingAction(null);
    onSaveAndExit(mutationInput);
  }

  function confirmConcede() {
    setPendingAction(null);
    onConcede(mutationInput);
  }

  return (
    <View
      accessibilityLabel="Game controls"
      style={[styles.root, { borderTopColor: colors.feltLine }]}
      testID={testId('game', 'lifecycle')}
    >
      {pendingAction === null ? (
        <>
          {canSaveAndExit ? (
            <ToolButton
              accessibilityLabel={
                isPending ? 'Saving or conceding game' : 'Save and exit'
              }
              disabled={isPending}
              icon="exit"
              onPress={() => setPendingAction('save')}
              testID={testId('game', 'lifecycle', 'save')}
            >
              Save & exit
            </ToolButton>
          ) : null}
          {rotateButton}
          <ToolButton
            disabled={isPending}
            icon="flag"
            onPress={() => setPendingAction('concede')}
            testID={testId('game', 'lifecycle', 'concede')}
          >
            Concede
          </ToolButton>
        </>
      ) : (
        <>
          <Button
            disabled={isPending}
            onPress={() => setPendingAction(null)}
            testID={testId('game', 'lifecycle', 'cancel')}
            variant="felt"
          >
            Cancel
          </Button>
          <Button
            disabled={isPending}
            onPress={
              pendingAction === 'save' ? confirmSaveAndExit : confirmConcede
            }
            testID={testId('game', 'lifecycle', pendingAction, 'confirm')}
            variant={pendingAction === 'save' ? 'gold' : 'destructive'}
          >
            {pendingAction === 'save' ? 'Confirm save' : 'Confirm concede'}
          </Button>
        </>
      )}
    </View>
  );
}

/** The height of the row at standard text sizes, border and gap included. */
export const CONTROLS_HEIGHT = 48;

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    minHeight: CONTROLS_HEIGHT,
    paddingTop: 3,
  },
});
