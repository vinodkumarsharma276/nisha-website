import { supabase } from './supabase';
import { blogs as staticBlogs } from '../data/blogs';
import { mergeBlogs, type Blog, type BlogPost } from './blogPosts';

function loadDemoBlogs(): Blog[] {
  try {
    return JSON.parse(localStorage.getItem('added_blogs') || '[]');
  } catch {
    return [];
  }
}

/**
 * Fetches blogs from Supabase (when configured) and merges them with the
 * static seed + any locally-added demo blogs. Falls back gracefully when the
 * backend is unavailable. Every returned post has a URL slug.
 */
export async function fetchBlogs(): Promise<BlogPost[]> {
  const demo = loadDemoBlogs();

  if (!supabase) {
    return mergeBlogs([...staticBlogs, ...demo]);
  }

  try {
    const { data, error } = await supabase
      .from('blogs')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return mergeBlogs([...staticBlogs, ...demo, ...((data as Blog[]) ?? [])]);
  } catch (err) {
    console.error('Failed to fetch blogs from Supabase, using static data', err);
    return mergeBlogs([...staticBlogs, ...demo]);
  }
}
