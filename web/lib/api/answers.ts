import { unstable_rethrow } from "next/navigation";

type Answer<T> = { data?: T; response: Response };

// What a page can't do without: a failure throws, so the visitor sees an error page and not an empty store
export async function required<T>(answer: Promise<Answer<T>>): Promise<T> {
  const { data, response } = await answer;
  if (data === undefined) throw new Error(`The API answered ${response.status}`);
  return data;
}

// Null when there's no such thing (404), or its address can't be right, such as an order number that's too long (400)
export async function found<T>(answer: Promise<Answer<T>>): Promise<T | null> {
  const { response } = await answer;
  return response.status === 404 || response.status === 400 ? null : required(answer);
}

// An extra the page is fine without, such as a count beside a link
export async function optional<T, F>(loading: Promise<T>, without: F): Promise<T | F> {
  try {
    return await loading;
  } catch (error) {
    // Next's own signals travel as errors too
    unstable_rethrow(error);
    console.error("Left out of the page:", error);
    return without;
  }
}
