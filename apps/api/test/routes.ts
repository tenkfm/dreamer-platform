import type { INestApplication } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { IS_PUBLIC } from '../src/common/decorators/public.decorator';
import { API_PREFIX } from '../src/setup-app';

export interface MountedRoute {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  /** OpenAPI style: /v1/dreams/{id} */
  path: string;
  isPublic: boolean;
}

const ROOT_PATHS = new Set(['/health', '/.well-known/apple-app-site-association', '/auth/verify']);

/**
 * Every route Nest actually mounts, read from the controllers' metadata - so
 * the tests can hold each one to a rule (closed by default, described in the
 * contract) without anybody keeping a list.
 */
export function mountedRoutes(app: INestApplication): MountedRoute[] {
  const discovery = app.get(DiscoveryService);
  const scanner = app.get(MetadataScanner);
  const reflector = app.get(Reflector);
  const routes: MountedRoute[] = [];

  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper;
    if (!instance || !metatype) continue;
    const base = String(Reflect.getMetadata(PATH_METADATA, metatype) ?? '');
    const prototype = Object.getPrototypeOf(instance) as object;
    for (const name of scanner.getAllMethodNames(prototype)) {
      const handler = (prototype as Record<string, unknown>)[name] as object;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
      if (method === undefined) continue;
      const sub = String(Reflect.getMetadata(PATH_METADATA, handler) ?? '');
      let path =
        `/${[base, sub].filter((part) => part && part !== '/').join('/')}`
          .replace(/\/+/g, '/')
          .replace(/\/$/, '') || '/';
      if (!ROOT_PATHS.has(path)) path = `/${API_PREFIX}${path}`;
      routes.push({
        method: RequestMethod[method].toLowerCase() as MountedRoute['method'],
        path: path.replace(/:(\w+)/g, '{$1}'),
        isPublic: !!reflector.getAllAndOverride<boolean>(IS_PUBLIC, [handler as never, metatype]),
      });
    }
  }
  return routes;
}
