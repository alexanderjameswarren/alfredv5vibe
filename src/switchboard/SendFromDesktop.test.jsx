import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import SendFromDesktop, { projectOfTag } from './SendFromDesktop';

const at = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/send/:runTag" element={<SendFromDesktop />} />
      </Routes>
    </MemoryRouter>
  );

test('shows the tag, its project and the desktop note', () => {
  at('/send/switchboard2-h8r-s17-c4mz');
  expect(screen.getByText('switchboard2-h8r-s17-c4mz')).toBeInTheDocument();
  expect(screen.getByText('switchboard2-h8r')).toBeInTheDocument();
  expect(screen.getByText(/only be sent from your desktop/i)).toBeInTheDocument();
  expect(screen.getByText(/Alfred extension/i)).toBeInTheDocument();
});

test('a tag it cannot read is shown without a project', () => {
  at('/send/not-a-tag');
  expect(screen.getByText('not-a-tag')).toBeInTheDocument();
  expect(screen.queryByText(/^Project/)).not.toBeInTheDocument();
});

test('projectOfTag', () => {
  expect(projectOfTag('parallel_threads-ab1-s9b-p1an')).toBe('parallel_threads-ab1');
  expect(projectOfTag('clip-7b-q4m2')).toBeNull();
});

test('projectOfTag reads a three-part thread code and still refuses bad tags', () => {
  expect(projectOfTag('skills-sbx4m-k3t-s4-h2qd')).toBe('skills-sbx4m-k3t');
  expect(projectOfTag('skills-sbx4m-k3t-s3b-h2qd')).toBe('skills-sbx4m-k3t');
  expect(projectOfTag('overwatch_docs-n8f-s3-p4zr')).toBe('overwatch_docs-n8f');
  for (const bad of [
    'Skills-sbx4m-k3t-s4-h2qd', // uppercase
    'skills-sbx4m-k3t-s-h2qd', // no step number
    'skills-sbx4m-k3t-s4bc-h2qd', // more than one letter after the step
    'skills-sbx4m-k3t-s4-h2q', // suffix too short
    'skills-sbx4m-k3t-s4-H2QD', // suffix uppercase
    'skills-s4-h2qd', // a code needs two parts
  ]) {
    expect(projectOfTag(bad)).toBeNull();
  }
});

test('the page shows a three-part thread code', () => {
  at('/send/skills-sbx4m-k3t-s4-h2qd');
  expect(screen.getByText('skills-sbx4m-k3t')).toBeInTheDocument();
});
