import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { supabase, type Blog } from '../lib/supabase';
import { categoryColors } from '../data/blogs';
import { useAdminAuth } from '../lib/useAdminAuth';
import AdminLogin from './admin/AdminLogin';
import BlogEditor, { type BlogFormData } from './admin/BlogEditor';
import { LIVE_SITE_NOTE } from './admin/liveSiteNote';

const emptyForm = (): BlogFormData => ({
  title: '',
  excerpt: '',
  content: '',
  date: new Date().toISOString().split('T')[0],
  readTime: '1 min read',
  category: 'Tax Law',
  views: '0',
});

const AdminBlogForm = () => {
  const { isAuthenticated, authChecked, login, logout } = useAdminAuth();
  const [existingBlogs, setExistingBlogs] = useState<Blog[]>([]);
  const [editing, setEditing] = useState<{ id: number | null; data: BlogFormData } | null>(null);
  const [status, setStatus] = useState('');

  const loadExisting = async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from('blogs')
      .select('*')
      .order('created_at', { ascending: false });
    setExistingBlogs((data as Blog[]) ?? []);
  };

  useEffect(() => {
    if (isAuthenticated) loadExisting();
  }, [isAuthenticated]);

  const startEdit = (blog: Blog) => {
    setStatus('');
    setEditing({
      id: blog.id ?? null,
      data: {
        title: blog.title || '',
        excerpt: blog.excerpt || '',
        content: blog.content || '',
        date: blog.date || '',
        readTime: blog.readTime || '',
        category: blog.category || 'Tax Law',
        views: blog.views || '0',
      },
    });
  };

  const openAddForm = () => {
    setStatus('');
    setEditing({ id: null, data: emptyForm() });
  };

  const handleLogout = async () => {
    await logout();
    setEditing(null);
  };

  const handleDelete = async (id?: number) => {
    if (!supabase || id == null) return;
    if (!window.confirm('Delete this article? This cannot be undone.')) return;
    const { error } = await supabase.from('blogs').delete().eq('id', id);
    setStatus(error ? `Error deleting: ${error.message}` : `Article deleted. ${LIVE_SITE_NOTE}`);
    loadExisting();
  };

  const saveBlog = async (data: BlogFormData): Promise<string | null> => {
    if (!supabase) return 'Blog backend is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';

    // Ensure we still have a valid Supabase session (JWT) before writing
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return 'Your login session expired. Your draft is saved on this device — log in again in a new tab, then press Publish again.';

    const blogData = {
      title: data.title,
      excerpt: data.excerpt,
      content: data.content,
      date: data.date,
      readTime: data.readTime,
      category: data.category,
      views: data.views,
    };

    const id = editing?.id ?? null;
    const { error } = id != null
      ? await supabase.from('blogs').update(blogData).eq('id', id)
      : await supabase.from('blogs').insert([blogData]);
    if (error) return `Could not save: ${error.message}`;

    setStatus(id != null ? `Updated “${data.title}”. ${LIVE_SITE_NOTE}` : `Published “${data.title}”. ${LIVE_SITE_NOTE}`);
    setEditing(null);
    loadExisting();
    return null;
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#f1f5f9] pt-16 flex items-center justify-center">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  if (!isAuthenticated) return <AdminLogin onLogin={login} />;

  if (editing) {
    return (
      <BlogEditor
        key={editing.id ?? 'new'}
        initial={editing.data}
        editingId={editing.id}
        onSave={saveBlog}
        onClose={() => setEditing(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f1f5f9] pt-16">
      <div className="container mx-auto px-4 sm:px-6 py-10 max-w-4xl">
        <div className="flex flex-wrap gap-4 justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#0f172a]">Manage Articles</h1>
            <p className="text-sm text-gray-500 mt-1">
              {existingBlogs.length} article{existingBlogs.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={openAddForm}
              className="bg-[#0e7490] text-white px-5 py-2.5 rounded-lg font-medium hover:opacity-90 transition"
            >
              + Write new article
            </button>
            <RouterLink to="/meadminmessages" className="text-sm text-[#0e7490] hover:underline">Messages</RouterLink>
            <RouterLink to="/meadmindeadlines" className="text-sm text-[#0e7490] hover:underline">Deadlines</RouterLink>
            <button onClick={handleLogout} className="text-sm text-red-600 hover:underline">Logout</button>
          </div>
        </div>

        {status && (
          <div className={`mb-6 p-4 rounded-lg text-sm ${status.startsWith('Error') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
            {status}{' '}
            {!status.startsWith('Error') && <RouterLink to="/blog" className="underline font-medium">View blog page</RouterLink>}
          </div>
        )}

        {existingBlogs.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-gray-500">
            No articles yet. Click “Write new article” to create your first one.
          </div>
        ) : (
          <div className="space-y-3">
            {existingBlogs.map((blog) => (
              <div key={blog.id} className="bg-white rounded-xl border border-gray-200 p-5 flex items-center justify-between gap-4">
                <button type="button" onClick={() => startEdit(blog)} className="min-w-0 text-left">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${categoryColors[blog.category] || 'bg-gray-100 text-gray-700'}`}>
                      {blog.category}
                    </span>
                    <span className="text-xs text-gray-400">{blog.date} · {blog.readTime}</span>
                  </div>
                  <p className="font-semibold text-[#0f172a] truncate hover:text-[#0e7490]">{blog.title}</p>
                  <p className="text-sm text-gray-500 line-clamp-1">{blog.excerpt}</p>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(blog)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 text-[#0e7490] hover:bg-gray-50 transition"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(blog.id)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 text-center">
          <RouterLink to="/" className="text-sm text-[#0e7490] hover:underline">Back to site</RouterLink>
        </div>
      </div>
    </div>
  );
};

export default AdminBlogForm;