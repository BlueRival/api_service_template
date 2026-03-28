import packageJson from '../../../../package.json' with { type: 'json' };
import { z } from 'zod';
import { Schema } from 'schemary';

export const PackageJsonSchema = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  main: z.string().optional(),
  scripts: z.record(z.string()).optional(),
  dependencies: z.record(z.string()).optional(),
  devDependencies: z.record(z.string()).optional(),
  peerDependencies: z.record(z.string()).optional(),
  optionalDependencies: z.record(z.string()).optional(),
  author: z
    .union([
      z.string(),
      z.object({
        name: z.string().optional(),
        email: z.string().optional(),
        url: z.string().optional(),
      }),
    ])
    .optional(),
  license: z.string().optional(),
  homepage: z.string().optional(),
  repository: z
    .union([
      z.string(),
      z.object({ type: z.string().optional(), url: z.string().optional() }),
    ])
    .optional(),
  keywords: z.array(z.string()).optional(),
  bugs: z
    .union([
      z.string(),
      z.object({ url: z.string().optional(), email: z.string().optional() }),
    ])
    .optional(),
});
export type PackageJson = z.infer<typeof PackageJsonSchema>;

export class PackageFileLoader {
  private readonly package: PackageJson;

  constructor() {
    this.package = PackageJsonSchema.parse(packageJson);
  }

  /**
   * Retrieves a cloned copy of the current package information.
   *
   * @return {PackageJson} A cloned instance of the package details stored in the current object.
   */
  get(): PackageJson {
    return Schema.clone(this.package);
  }
}
