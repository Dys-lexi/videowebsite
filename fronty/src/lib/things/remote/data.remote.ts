import { API_URL } from '$lib/things/config';
import { query } from '$app/server';
	import type { Video, Coolfunfacts } from '$lib/things/types';
import * as v from 'valibot';
export const thumbnail = query(v.string(), async (url) => {
	let status = 500;

    try {
        // console.log(`${API_URL}/thumbnail/${url}`)
		const response = await fetch(`${API_URL}/thumbnail/${url}`, {
			method: 'GET'
		});

		status = response.status;

		if (!response.ok) {
			return { thumb: '', statuscode: status };
		}

		const contentType = response.headers.get('content-type') ?? 'image/jpeg';
		const bytes = new Uint8Array(await response.arrayBuffer());
		let binary = '';

		for (const byte of bytes) {
			binary += String.fromCharCode(byte);
		}

		return { thumb: `data:${contentType};base64,${btoa(binary)}`, statuscode: status };
	} catch {
		return { thumb: '', statuscode: status };
	}
});


export const morevideos =  query(
	v.object({
		mostrecentindex: v.number(),
		// Active filters keyed by db column (see /filterlist). Absent/empty means
		// no filtering; forwarded verbatim as extra keys in the request body,
		// which is exactly what /videonames reads them back out of.
		filters: v.optional(v.record(v.string(), v.any()))
	}),
	async ({ mostrecentindex, filters }) => {
	let status = 500;

    try {
        // console.log(`${API_URL}/thumbnail/${url}`)
		const response = await fetch(`${API_URL}/videonames`, {
			method: 'POST',
						body: JSON.stringify({ mostrecentindex, ...(filters ?? {}) }),
				headers: { 'Content-Type': 'application/json' }
		});

		status = response.status;

		if (!response.ok) {
            return { videos: [], statuscode: status };
		}
  
		// console.log(await response.json())

		return { videos: (await response.json()), statuscode: status };
	} catch {
        return { videos: [], statuscode: status };
	}
});


export const durations = query(async () => {
	let status = 500;

    try {
        // console.log(`${API_URL}/thumbnail/${url}`)
		const response = await fetch(`${API_URL}/durations`, {
			method: 'GET'
		});

		status = response.status;

		if (!response.ok) {
            return { durations: null, statuscode: status };
		}
  
		// console.log(await response.json())

		return { durations: (await response.json()), statuscode: status };
	} catch {
        return { durations: null, statuscode: status };
	}
});

export const filters = query(async () => {
	let status = 500;

    try {
        // console.log(`${API_URL}/thumbnail/${url}`)
		const response = await fetch(`${API_URL}/filterlist`, {
			method: 'GET'
		});

		status = response.status;

		if (!response.ok) {
            return { filters: null, statuscode: status };
		}
  
		// console.log(await response.json())

		return { filters: (await response.json()), statuscode: status };
	} catch {
        return { filters: null, statuscode: status };
	}
});

// Just the filter categories (key + label), no values. Cheap and DB-free, so
// it can be awaited (blocking) in page.server.ts to render a placeholder filter
// bar before the heavier /filterlist finishes loading on the client.
export const filtertypes = query(async () => {
	let status = 500;

	try {
		const response = await fetch(`${API_URL}/filtertypes`, {
			method: 'GET'
		});

		status = response.status;

		if (!response.ok) {
			return { filtertypes: null, statuscode: status };
		}

		return { filtertypes: (await response.json()), statuscode: status };
	} catch {
		return { filtertypes: null, statuscode: status };
	}
});



export const getmoredetail = query(v.string(), async (url) => {
	let status = 500;

    try {
        // console.log(`${API_URL}/thumbnail/${url}`)
		const response = await fetch(`${API_URL}/detail/${url}`, {
			method: 'GET'
		});

		status = response.status;

		if (!response.ok) {
            return { detail: null, statuscode: status };
		}
  
		

		return { detail: (await response.json()).data, statuscode: status };
	} catch {
        return { detail: null, statuscode: status };
	}
});
