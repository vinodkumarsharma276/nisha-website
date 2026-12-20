import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import sample from '../../../docs/samples/blog-rich-text-sample.md?raw';
import BlogEditor, { type BlogFormData } from './BlogEditor';

const blank: BlogFormData = {
  title: '', excerpt: '', content: '', date: '2026-12-20', readTime: '1 min read', category: 'Tax Law', views: '0',
};
const file = (content: string, name: string, type = '') => new File([content], name, { type });

const renderEditor = async (initial: Partial<BlogFormData> = {}) => {
  const onSave = vi.fn().mockResolvedValue(null);
  const { container } = render(<BlogEditor initial={{ ...blank, ...initial }} editingId={null} onSave={onSave} onClose={vi.fn()} />);
  await waitFor(() => expect(container.querySelector('.ProseMirror')).not.toBeNull());
  return { container, onSave };
};

const previewTab = () => screen.getByRole('tab', { name: 'Preview' });

describe('BlogEditor Markdown upload', () => {
  it('uploads a .md file into an empty article and shows the preview', async () => {
    await renderEditor();
    await userEvent.upload(screen.getByLabelText('Upload Markdown file'), file(sample, 'gst-guide.md'));

    await waitFor(() => expect(previewTab()).toHaveAttribute('aria-selected', 'true'));
    expect(screen.getByRole('status')).toHaveTextContent('Imported “gst-guide.md”');
    expect(screen.getAllByText('GST Returns in 2026 — A Practical Guide for Small Businesses').length).toBeGreaterThan(0);
    expect(screen.getAllByText('GST').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 2, name: 'Which returns do you need to file?' })).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Start formatting' }));
    expect(screen.getByRole('tab', { name: 'Write' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Article title')).toHaveValue('GST Returns in 2026 — A Practical Guide for Small Businesses');
  });

  it('publishes the uploaded article with its front matter details', async () => {
    const { onSave } = await renderEditor();
    await userEvent.upload(screen.getByLabelText('Upload Markdown file'), file(sample, 'gst-guide.md'));
    await waitFor(() => expect(previewTab()).toHaveAttribute('aria-selected', 'true'));

    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      title: 'GST Returns in 2026 — A Practical Guide for Small Businesses',
      category: 'GST',
      excerpt: expect.stringMatching(/^Which GST returns you must file/),
      content: expect.stringContaining('<mark>practical tips</mark>'),
    }));
  });

  it('asks whether to replace or insert when the article already has content', async () => {
    await renderEditor({ title: 'Draft', content: '<p>Existing text</p>' });
    await userEvent.upload(screen.getByLabelText('Upload Markdown file'), file('## New section', 'extra.md'));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('AI answer or Markdown')).toHaveValue('## New section');
    expect(screen.getByText('extra.md')).toBeInTheDocument();
    expect(screen.getByLabelText('Insert at cursor')).toBeChecked();
  });

  it('imports a .md file dropped on the editor', async () => {
    await renderEditor();
    fireEvent.drop(screen.getByLabelText('Article title'), {
      dataTransfer: { files: [file('# Dropped title\n\nDropped body', 'drop.md')], types: ['Files'] },
    });

    await waitFor(() => expect(previewTab()).toHaveAttribute('aria-selected', 'true'));
    expect(screen.getAllByText('Dropped body').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Dropped title').length).toBeGreaterThan(0);
  });

  it('shows an error for files that are not Markdown', async () => {
    await renderEditor();
    fireEvent.change(screen.getByLabelText('Upload Markdown file'), { target: { files: [file('x', 'scan.pdf', 'application/pdf')] } });
    expect(await screen.findByText(/“scan\.pdf” isn’t a Markdown file/)).toBeInTheDocument();

    fireEvent.drop(screen.getByLabelText('Article title'), {
      dataTransfer: { files: [file('x', 'photo.png', 'image/png')], types: ['Files'] },
    });
    expect(await screen.findByText(/“photo\.png” isn’t a Markdown file/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Write' })).toHaveAttribute('aria-selected', 'true');
  });
});
