import { createElement, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { RouteErrorBoundary } from '@/client/components/ErrorBoundary';

function BrokenView(): never {
  throw new Error('render-boom');
}

describe('RouteErrorBoundary', () => {
  it('renders the fallback for a latched error instead of re-rendering children', () => {
    const boundary = new RouteErrorBoundary({
      fallback: (error: Error) => createElement('div', { role: 'alert' }, `fallback:${error.message}`),
      children: createElement(BrokenView),
    });
    boundary.state = RouteErrorBoundary.getDerivedStateFromError(new Error('render-boom'));

    const rendered = boundary.render() as ReactElement<{ children: string }>;
    expect(rendered.props.children).toBe('fallback:render-boom');
  });

  it('renders children untouched while no error is latched', () => {
    const child = createElement(BrokenView);
    const boundary = new RouteErrorBoundary({ fallback: () => null, children: child });
    expect(boundary.render()).toBe(child);
  });

  it('normalizes non-Error thrown values into Error instances', () => {
    const state = RouteErrorBoundary.getDerivedStateFromError('string-boom');
    expect(state.error).toBeInstanceOf(Error);
    expect(state.error?.message).toBe('string-boom');
  });
});
