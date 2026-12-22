/* eslint-env jest */
import { act, create } from 'react-test-renderer';
import { useQuery } from '../src/hooks';

/** Captures the hook's latest state on each render. */
function Probe({ id, fetcher, out }) {
  out.current = useQuery(() => fetcher(id), [id]);
  return null;
}

test('changing inputs (another child) clears the previous data instead of showing it while loading', async () => {
  const pending = {};
  const fetcher = (id) => new Promise((resolve) => (pending[id] = resolve));
  const out = { current: null };
  let r;
  await act(async () => {
    r = create(<Probe id="a" fetcher={fetcher} out={out} />);
  });
  await act(async () => pending.a({ child: 'a' }));
  expect(out.current.data).toEqual({ child: 'a' });

  await act(async () => r.update(<Probe id="b" fetcher={fetcher} out={out} />));
  expect(out.current.data).toBeUndefined();
  expect(out.current.loading).toBe(true);

  // A late answer for the old child is ignored.
  await act(async () => pending.a({ child: 'a-late' }));
  expect(out.current.data).toBeUndefined();
  await act(async () => pending.b({ child: 'b' }));
  expect(out.current.data).toEqual({ child: 'b' });
});

test('pull-to-refresh keeps showing the current data', async () => {
  let n = 0;
  let release;
  const fetcher = () => (n++ === 0 ? Promise.resolve({ v: 1 }) : new Promise((resolve) => (release = resolve)));
  const out = { current: null };
  await act(async () => {
    create(<Probe id="a" fetcher={fetcher} out={out} />);
  });
  await act(async () => {
    out.current.refresh();
  });
  expect(out.current.data).toEqual({ v: 1 });
  expect(out.current.refreshing).toBe(true);
  await act(async () => release({ v: 2 }));
  expect(out.current.data).toEqual({ v: 2 });
});
