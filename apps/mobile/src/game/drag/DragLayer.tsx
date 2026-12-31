import type { Card, Position } from '@sequence/game-logic';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, type PanGesture } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';

import { CardFace } from '../cards/CardFace.tsx';
import type { BoardLayoutMap } from '../GameBoard/layout-map.ts';
import { useDragChip } from './use-drag-chip.ts';

export interface DragLayerProps {
  readonly card: Card | null;
  readonly children?: (layer: ReactNode, handGesture: PanGesture) => ReactNode;
  readonly enabled?: boolean;
  readonly layoutMap: BoardLayoutMap;
  readonly onCancel?: () => void;
  readonly onDrop?: (position: Position) => void;
  readonly onHoverChange?: (position: Position | null) => void;
}

export function DragLayer({
  card,
  children,
  enabled = true,
  layoutMap,
  onCancel,
  onDrop,
  onHoverChange,
}: DragLayerProps) {
  const drag = useDragChip({
    card,
    enabled,
    layoutMap,
    onCancel,
    onDrop,
    onHoverChange,
  });
  const hoveredFrame =
    drag.hoveredPosition === null
      ? undefined
      : layoutMap.getFrame(drag.hoveredPosition);

  const layer = (
    <GestureDetector gesture={drag.gesture}>
      <View
        ref={drag.boardRef}
        pointerEvents={enabled && card !== null ? 'auto' : 'box-none'}
        style={styles.layer}
        testID="drag.layer"
      >
        {drag.hoveredPosition !== null && hoveredFrame !== undefined ? (
          <View
            pointerEvents="none"
            style={[
              styles.hoverConfirm,
              {
                height: hoveredFrame.height,
                left: hoveredFrame.x,
                top: hoveredFrame.y,
                width: hoveredFrame.width,
              },
            ]}
            testID={`drag.hover-confirm.${drag.hoveredPosition}`}
          />
        ) : null}
        {card === null ? null : (
          <Animated.View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={[styles.ghost, drag.ghostStyle]}
            testID="drag.ghost"
          >
            <CardFace card={card} size="hand" testID="drag.ghost.card" />
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
  return children ? children(layer, drag.handGesture) : layer;
}

const styles = StyleSheet.create({
  ghost: {
    left: -36,
    position: 'absolute',
    // Keep the 72 pt card above the fingertip and leave the target visible.
    bottom: '100%',
    marginBottom: 22,
    zIndex: 20,
  },
  hoverConfirm: {
    backgroundColor: 'rgba(255,220,100,0.35)',
    borderColor: '#ffdc64',
    borderRadius: 4,
    borderWidth: 3,
    position: 'absolute',
    zIndex: 18,
  },
  layer: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 30,
  },
});
