import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: '../../schemas/graphql/schema.graphql',
  // No `documents`: this is a schema-first setup. The `typescript` and
  // `typescript-resolvers` plugins generate purely from the schema, and the
  // apps carry no client-side `gql` operations to scan.
  generates: {
    'src/graphql/types.generated.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        // Nullable fields stay optional (`field?: Maybe<T>`), the shape the
        // resolvers are written against.
        declarationKind: 'interface',
        useTypeImports: true,
        contextType: '../types.js#GraphQLContext',
        scalars: {
          DateTime: 'string',
          JSONObject: 'Record<string, unknown>'
        }
      }
    }
  }
};

export default config;
