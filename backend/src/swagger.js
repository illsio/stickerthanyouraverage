// Static OpenAPI 3.0 spec describing all StickerWall endpoints.
export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'StickerWall API',
    version: '1.0.0',
    description:
      'Community platform for street stickers. Upload stickers, browse the random wall and the newest feed.',
  },
  servers: [{ url: '/', description: 'Current host' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Sticker: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          url: { type: 'string' },
          filename: { type: 'string' },
          title: { type: 'string', nullable: true },
          tags: { type: 'array', items: { type: 'string' } },
          fanclub: { type: 'string', nullable: true },
          mimeType: { type: 'string' },
          size: { type: 'integer' },
          uploader: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string' },
              username: { type: 'string' },
            },
          },
          upvotes: { type: 'integer' },
          comments: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          token: { type: 'string' },
          user: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              username: { type: 'string' },
              email: { type: 'string' },
              role: { type: 'string', enum: ['user', 'admin'] },
            },
          },
        },
      },
      Error: {
        type: 'object',
        properties: { error: { type: 'string' } },
      },
    },
  },
  paths: {
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'email', 'password'],
                properties: {
                  username: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 6 },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } },
            },
          },
          409: { description: 'Username or email already taken' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login with username (or email) and password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'password'],
                properties: {
                  username: { type: 'string', description: 'username or email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } },
            },
          },
          401: { description: 'Invalid credentials' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get the currently authenticated user',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'OK' },
          401: { description: 'Not authenticated' },
        },
      },
    },
    '/api/stickers/upload': {
      post: {
        tags: ['Stickers'],
        summary: 'Upload a sticker image (jpg/png/webp, max 10MB)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                  title: { type: 'string' },
                  tags: { type: 'string', description: 'Comma-separated tags' },
                  fanclub: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/Sticker' } },
            },
          },
          400: { description: 'Validation error' },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/api/stickers': {
      get: {
        tags: ['Stickers'],
        summary: 'List stickers (newest first, paginated)',
        parameters: [
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 40, maximum: 100 } },
          { in: 'query', name: 'offset', schema: { type: 'integer', default: 0 } },
        ],
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    items: { type: 'array', items: { $ref: '#/components/schemas/Sticker' } },
                    total: { type: 'integer' },
                    limit: { type: 'integer' },
                    offset: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/stickers/random': {
      get: {
        tags: ['Stickers'],
        summary: 'Get random stickers for the wall (20-40)',
        parameters: [
          {
            in: 'query',
            name: 'count',
            schema: { type: 'integer', default: 30, minimum: 1, maximum: 40 },
          },
        ],
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    items: { type: 'array', items: { $ref: '#/components/schemas/Sticker' } },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/stickers/{id}': {
      get: {
        tags: ['Stickers'],
        summary: 'Get a single sticker (with comments)',
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Stickers'],
        summary: 'Delete a sticker (owner or admin) from MinIO and the database',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: {
          204: { description: 'Deleted' },
          403: { description: 'Forbidden' },
          404: { description: 'Not found' },
        },
      },
    },
    '/api/stickers/{id}/upvote': {
      post: {
        tags: ['Stickers'],
        summary: 'Toggle an upvote on a sticker',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/api/stickers/{id}/comments': {
      post: {
        tags: ['Stickers'],
        summary: 'Add a comment to a sticker',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['body'],
                properties: { body: { type: 'string' } },
              },
            },
          },
        },
        responses: { 201: { description: 'Created' } },
      },
    },
  },
};
