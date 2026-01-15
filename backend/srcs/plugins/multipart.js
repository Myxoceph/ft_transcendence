import multipart from '@fastify/multipart';

export default async function multipartPlugin(fastify) {
	await fastify.register(multipart, {
		limits: {
			fileSize: 5 * 1024 * 1024,
			files: 1,
		},
	});
}
