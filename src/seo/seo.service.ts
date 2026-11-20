import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { Product } from '../products/entities/product.entity';
import { SeoMetadata } from './entities/seo-metadata.entity';
import { UrlRedirect } from './entities/url-redirect.entity';
import { SeoEntityType } from './enums/seo-entity-type.enum';
import { UpdateProductSeoDto } from './dto/update-product-seo.dto';
import { CreateUrlRedirectDto } from './dto/create-url-redirect.dto';
import { UpdateUrlRedirectDto } from './dto/update-url-redirect.dto';
import { UrlRedirectQueryDto } from './dto/url-redirect-query.dto';

/**
 * Provides SEO metadata, URL redirect administration, and public redirect
 * resolution.
 *
 * Product metadata is stored polymorphically using SeoEntityType.PRODUCT.
 * Redirects are restricted to internal paths so this feature cannot be used
 * as an open-redirect endpoint.
 *
 * Administrative operations are consumed by SeoController, while
 * read-only redirect resolution is exposed through SeoPublicController.
 *
 * @class SeoService
 */
@Injectable()
export class SeoService {
  /**
   * Creates the SEO service.
   *
   * @param dataSource TypeORM data source used for repository access and
   * transactional persistence.
   */
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Returns SEO metadata for an existing product.
   *
   * Products without an SEO row receive a virtual default object; this method
   * does not create a database row as a side effect.
   *
   * @param productId Product identifier.
   * @returns Stored metadata or defaults.
   * @throws NotFoundException When the product does not exist.
   */
  async getProductSeo(
    productId: number,
  ): Promise<SeoMetadata | Record<string, unknown>> {
    const product = await this.dataSource.getRepository(Product).findOne({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException('Product was not found.');
    }

    const metadata = await this.dataSource.getRepository(SeoMetadata).findOne({
      where: { entityType: SeoEntityType.PRODUCT, entityId: productId },
    });

    return (
      metadata ?? {
        entityType: SeoEntityType.PRODUCT,
        entityId: productId,
        metaTitle: null,
        metaDescription: null,
        canonicalUrl: null,
        ogTitle: null,
        ogDescription: null,
        ogImage: null,
        twitterTitle: null,
        twitterDescription: null,
        twitterImage: null,
        index: true,
        follow: true,
        structuredDataOverride: null,
      }
    );
  }

  /**
   * Creates or updates the SEO metadata row for a product.
   *
   * The product row is locked while metadata is updated to keep concurrent
   * administrative operations for the same product consistent.
   *
   * @param productId Product identifier.
   * @param dto Partial metadata payload.
   * @returns Persisted metadata.
   * @throws NotFoundException When the product does not exist.
   */
  async updateProductSeo(
    productId: number,
    dto: UpdateProductSeoDto,
  ): Promise<SeoMetadata> {
    return this.dataSource.transaction(async (manager) => {
      const product = await manager.getRepository(Product).findOne({
        where: { id: productId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!product) {
        throw new NotFoundException('Product was not found.');
      }

      const repository = manager.getRepository(SeoMetadata);

      let metadata = await repository.findOne({
        where: { entityType: SeoEntityType.PRODUCT, entityId: productId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!metadata) {
        metadata = repository.create({
          entityType: SeoEntityType.PRODUCT,
          entityId: productId,
          index: true,
          follow: true,
        });
      }

      this.assignDefined(metadata, dto);

      return repository.save(metadata);
    });
  }

  /**
   * Resolves a public storefront path against the active redirect registry.
   *
   * This method is intentionally read-only and does not follow redirect
   * chains. It returns the configured immediate destination so the consumer
   * can issue the appropriate HTTP redirect using the stored status code.
   *
   * Soft-deleted redirect records are excluded by TypeORM's default
   * repository behavior.
   *
   * @param path Relative internal URL path to resolve.
   * @returns `{ found: true, toPath, statusCode }` when a matching redirect
   * exists, or `{ found: false }` when no active redirect is configured.
   * @throws BadRequestException When the supplied path is not a valid
   * internal path.
   */
  async resolveRedirect(
    path: string,
  ): Promise<
    { found: true; toPath: string; statusCode: number } | { found: false }
  > {
    const fromPath = this.normalizePath(path);

    const redirect = await this.dataSource.getRepository(UrlRedirect).findOne({
      where: { fromPath },
      select: {
        id: true,
        fromPath: true,
        toPath: true,
        statusCode: true,
      },
    });

    if (!redirect) {
      return { found: false };
    }

    return {
      found: true,
      toPath: redirect.toPath,
      statusCode: redirect.statusCode,
    };
  }

  /**
   * Returns a paginated list of URL redirects.
   *
   * The optional search term matches either the source or destination path.
   * Soft-deleted redirects are excluded from the administrative listing.
   *
   * @param query Pagination and optional search filters.
   * @returns Redirect records and pagination metadata.
   */
  async findRedirects(query: UrlRedirectQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const builder = this.dataSource
      .getRepository(UrlRedirect)
      .createQueryBuilder('redirect');

    if (query.search?.trim()) {
      const search = `%${query.search.trim()}%`;

      builder.where(
        '(redirect.fromPath LIKE :search OR redirect.toPath LIKE :search)',
        { search },
      );
    }

    builder.orderBy('redirect.updatedAt', 'DESC');
    builder.skip((page - 1) * limit).take(limit);

    const [items, total] = await builder.getManyAndCount();

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Creates a redirect after validating uniqueness and cycle safety.
   *
   * The source and destination must be valid internal paths. Duplicate source
   * paths and redirect loops are rejected before persistence.
   *
   * @param dto Redirect definition.
   * @returns Newly created redirect.
   * @throws BadRequestException When the path is invalid, duplicated, or
   * would create a redirect loop.
   */
  async createRedirect(dto: CreateUrlRedirectDto): Promise<UrlRedirect> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(UrlRedirect);

      const fromPath = this.normalizePath(dto.fromPath);
      const toPath = this.normalizePath(dto.toPath);

      this.assertDifferentPaths(fromPath, toPath);
      await this.assertSourceAvailable(manager, fromPath);
      await this.assertNoCycle(manager, fromPath, toPath);

      return repository.save(
        repository.create({
          fromPath,
          toPath,
          statusCode: dto.statusCode ?? 301,
        }),
      );
    });
  }

  /**
   * Updates a redirect and validates the resulting redirect graph.
   *
   * The existing redirect row is locked while the new source and destination
   * are validated and persisted.
   *
   * @param id Redirect identifier.
   * @param dto Partial redirect definition.
   * @returns Updated redirect.
   * @throws NotFoundException When the redirect does not exist.
   * @throws BadRequestException When the new paths are invalid, duplicated,
   * or would create a redirect loop.
   */
  async updateRedirect(
    id: number,
    dto: UpdateUrlRedirectDto,
  ): Promise<UrlRedirect> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(UrlRedirect);

      const redirect = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!redirect) {
        throw new NotFoundException('Redirect was not found.');
      }

      const fromPath = this.normalizePath(dto.fromPath ?? redirect.fromPath);
      const toPath = this.normalizePath(dto.toPath ?? redirect.toPath);

      this.assertDifferentPaths(fromPath, toPath);

      const duplicate = await repository
        .createQueryBuilder('redirect')
        .where('redirect.fromPath = :fromPath', { fromPath })
        .andWhere('redirect.id != :id', { id })
        .getOne();

      if (duplicate) {
        throw new BadRequestException(
          'A redirect already exists for this source path.',
        );
      }

      await this.assertNoCycle(manager, fromPath, toPath, id);

      redirect.fromPath = fromPath;
      redirect.toPath = toPath;

      if (dto.statusCode !== undefined) {
        redirect.statusCode = dto.statusCode;
      }

      return repository.save(redirect);
    });
  }

  /**
   * Soft-deletes a redirect.
   *
   * The record remains in the database for auditability but is no longer
   * returned by normal redirect lookups.
   *
   * @param id Redirect identifier.
   * @returns Resolves when the redirect has been soft-deleted.
   * @throws NotFoundException When the redirect does not exist or is already
   * deleted.
   */
  async removeRedirect(id: number): Promise<void> {
    const result = await this.dataSource
      .getRepository(UrlRedirect)
      .softDelete(id);

    if (!result.affected) {
      throw new NotFoundException('Redirect was not found.');
    }
  }

  /**
   * Copies explicitly supplied DTO properties onto an SEO metadata entity.
   *
   * Undefined values are ignored so PATCH requests preserve existing values
   * for fields omitted from the payload. Explicit null values are retained
   * for nullable metadata fields.
   *
   * @param target Metadata entity being updated.
   * @param source Validated metadata update DTO.
   */
  private assignDefined(
    target: SeoMetadata,
    source: UpdateProductSeoDto,
  ): void {
    const keys: (keyof UpdateProductSeoDto)[] = [
      'metaTitle',
      'metaDescription',
      'canonicalUrl',
      'ogTitle',
      'ogDescription',
      'ogImage',
      'twitterTitle',
      'twitterDescription',
      'twitterImage',
      'index',
      'follow',
      'structuredDataOverride',
    ];

    for (const key of keys) {
      if (source[key] !== undefined) {
        (target as unknown as Record<string, unknown>)[key] = source[key];
      }
    }
  }

  /**
   * Normalizes and validates a relative internal URL path.
   *
   * External URLs, protocol-relative paths, backslashes, and newline
   * characters are rejected to prevent open redirects and header injection.
   *
   * @param path Untrusted path value.
   * @returns Trimmed internal path.
   * @throws BadRequestException When the path is invalid.
   */
  private normalizePath(path: string): string {
    if (typeof path !== 'string') {
      throw new BadRequestException(
        'Redirect paths must be valid internal paths.',
      );
    }

    const normalized = path.trim();

    if (
      !normalized.startsWith('/') ||
      normalized.startsWith('//') ||
      normalized.includes('\\') ||
      /[\r\n]/.test(normalized)
    ) {
      throw new BadRequestException(
        'Redirect paths must be valid internal paths.',
      );
    }

    return normalized;
  }

  /**
   * Ensures a redirect source and destination are not identical.
   *
   * @param fromPath Redirect source path.
   * @param toPath Redirect destination path.
   * @throws BadRequestException When both paths are identical.
   */
  private assertDifferentPaths(fromPath: string, toPath: string): void {
    if (fromPath === toPath) {
      throw new BadRequestException(
        'Redirect source and destination must differ.',
      );
    }
  }

  /**
   * Ensures no active redirect already owns the supplied source path.
   *
   * @param manager Transaction-scoped entity manager.
   * @param fromPath Redirect source path.
   * @returns Resolves when the source path is available.
   * @throws BadRequestException When an active redirect already uses it.
   */
  private async assertSourceAvailable(
    manager: EntityManager,
    fromPath: string,
  ): Promise<void> {
    const existing = await manager.getRepository(UrlRedirect).findOne({
      where: { fromPath },
    });

    if (existing) {
      throw new BadRequestException(
        'A redirect already exists for this source path.',
      );
    }
  }

  /**
   * Rejects a redirect if following existing redirects from its destination
   * would eventually return to the source path or encounter an existing loop.
   *
   * The traversal is bounded to prevent unreasonably long redirect chains
   * from being accepted.
   *
   * @param manager Transaction-scoped entity manager.
   * @param fromPath Proposed redirect source.
   * @param toPath Proposed redirect destination.
   * @param excludedId Optional redirect ID excluded during an update.
   * @returns Resolves when no cycle is detected.
   * @throws BadRequestException When the redirect creates a loop or the
   * existing chain exceeds the maximum validation depth.
   */
  private async assertNoCycle(
    manager: EntityManager,
    fromPath: string,
    toPath: string,
    excludedId?: number,
  ): Promise<void> {
    const repository = manager.getRepository(UrlRedirect);
    const visited = new Set<string>([fromPath]);
    let current = toPath;

    for (let depth = 0; depth < 100; depth += 1) {
      if (visited.has(current)) {
        throw new BadRequestException(
          'This redirect would create a redirect loop.',
        );
      }

      visited.add(current);

      const builder = repository
        .createQueryBuilder('redirect')
        .where('redirect.fromPath = :fromPath', { fromPath: current });

      if (excludedId !== undefined) {
        builder.andWhere('redirect.id != :excludedId', { excludedId });
      }

      const next = await builder.getOne();

      if (!next) {
        return;
      }

      current = next.toPath;
    }

    throw new BadRequestException(
      'Redirect chain exceeds the maximum validation depth.',
    );
  }
}
