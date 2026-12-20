import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AiImportDialog from './AiImportDialog';

const md = '---\ntitle: Advance tax dates\ncategory: Tax Law\n---\n## When to pay\n- 15 June';
const file = (content: string, name: string, type = '') => new File([content], name, { type });

const setup = (props: Partial<Parameters<typeof AiImportDialog>[0]> = {}) => {
  const onImport = vi.fn();
  render(<AiImportDialog hasContent={false} onImport={onImport} onClose={vi.fn()} {...props} />);
  return { onImport, textarea: screen.getByLabelText('AI answer or Markdown') as HTMLTextAreaElement };
};

describe('AiImportDialog file upload', () => {
  it('loads a picked .md file into the text box and shows the detected details', async () => {
    const { textarea } = setup();
    await userEvent.upload(screen.getByLabelText('Markdown file'), file(md, 'advance-tax.md'));

    await waitFor(() => expect(textarea.value).toBe(md));
    expect(screen.getByText('advance-tax.md')).toBeInTheDocument();
    expect(screen.getByText('Advance tax dates')).toBeInTheDocument();
    expect(screen.getByText('Tax Law')).toBeInTheDocument();
  });

  it('loads a .md file dropped on the text box', async () => {
    const { textarea } = setup();
    fireEvent.drop(textarea, { dataTransfer: { files: [file(md, 'dropped.md')], types: ['Files'] } });
    await waitFor(() => expect(textarea.value).toBe(md));
  });

  it('shows an error for files that are not Markdown and keeps the text', async () => {
    const { textarea } = setup({ initialText: 'keep me' });
    fireEvent.drop(textarea, { dataTransfer: { files: [file('%PDF', 'notice.pdf', 'application/pdf')], types: ['Files'] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('“notice.pdf” isn’t a Markdown file');

    fireEvent.change(screen.getByLabelText('Markdown file'), { target: { files: [file('', 'empty.md')] } });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('“empty.md” is empty'));
    expect(textarea.value).toBe('keep me');
  });

  it('imports a pre-filled file with the chosen mode', async () => {
    const { onImport } = setup({ hasContent: true, initialText: md, initialFileName: 'advance-tax.md' });
    expect(screen.getByText('advance-tax.md')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Replace whole article'));
    await userEvent.click(screen.getByRole('button', { name: 'Import article' }));

    expect(onImport).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Advance tax dates', category: 'Tax Law', html: '<h2>When to pay</h2><ul><li>15 June</li></ul>' }),
      'replace',
    );
  });
});
