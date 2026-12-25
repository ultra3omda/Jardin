import { RequestMethod, type INestApplication, type Type } from '@nestjs/common';
import {
  CUSTOM_ROUTE_ARGS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { DiscoveryService, MetadataScanner, ModulesContainer } from '@nestjs/core';
import type { UserRole } from '@prisma/client';

import { IS_PUBLIC_KEY } from '../../src/auth/decorators/public.decorator';
import { ROLES_KEY } from '../../src/auth/decorators/roles.decorator';

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** A route of the API, as its controller declares it. */
export interface Route {
  /** "PATCH /students/:id" */
  name: string;
  method: Method;
  /** Without the `/api` prefix. */
  path: string;
  /** Open to the whole world, to every account, or to these roles only. */
  access: 'public' | 'signed-in' | UserRole[];
  /** The class that validates the body, if the route reads one. */
  body?: Type;
  /** The class that validates the query, if the route reads one. */
  query?: Type;
  /** The query parameters the handler reads one by one, by name. */
  queryNames: string[];
  takesFile: boolean;
}

/** Every route of the application. */
export function routesOf(app: INestApplication): Route[] {
  const scanner = new MetadataScanner();
  const routes = new DiscoveryService(app.get(ModulesContainer))
    .getControllers()
    .flatMap(({ instance, metatype }) => {
      const prototype = Object.getPrototypeOf(instance) as Record<string, Handler>;
      return scanner
        .getAllMethodNames(prototype)
        .filter((name) => Reflect.hasMetadata(PATH_METADATA, prototype[name]!))
        .map((name) => routeOf(metatype as Type, prototype, name));
    });
  return routes.sort((a, b) => a.name.localeCompare(b.name));
}

type Handler = (...args: unknown[]) => unknown;

function routeOf(controller: Type, prototype: Record<string, Handler>, name: string): Route {
  const handler = prototype[name]!;
  const segments = [controller, handler].map(
    (target) => Reflect.getMetadata(PATH_METADATA, target) as string,
  );
  const path = `/${segments.join('/')}`.replace(/\/+/g, '/').replace(/(?<=.)\/$/, '');
  const verb = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod];
  return {
    name: `${verb} ${path}`,
    method: verb.toLowerCase() as Method,
    path,
    access: accessOf(controller, handler),
    ...inputsOf(controller, prototype, name),
  };
}

function accessOf(controller: Type, handler: Handler): Route['access'] {
  const read = <T>(key: string): T | undefined =>
    (Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, controller)) as T | undefined;
  if (read<boolean>(IS_PUBLIC_KEY)) return 'public';
  const roles = read<UserRole[]>(ROLES_KEY);
  // As for the guard, an empty list is no restriction.
  return roles?.length ? roles : 'signed-in';
}

function inputsOf(
  controller: Type,
  prototype: object,
  name: string,
): Pick<Route, 'body' | 'query' | 'queryNames' | 'takesFile'> {
  const types = Reflect.getMetadata('design:paramtypes', prototype, name) as Type[];
  const declared = (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) ?? {}) as Record<
    string,
    { index: number; data?: string }
  >;
  const args = Object.entries(declared)
    .filter(([key]) => !key.includes(CUSTOM_ROUTE_ARGS_METADATA))
    .map(([key, { index, data }]) => ({ kind: parseInt(key, 10), type: types[index], data }));
  const whole = (kind: RouteParamtypes): Type | undefined =>
    args.find((arg) => arg.kind === kind && !arg.data)?.type;
  return {
    body: whole(RouteParamtypes.BODY),
    query: whole(RouteParamtypes.QUERY),
    queryNames: args.flatMap(({ kind, data }) =>
      kind === RouteParamtypes.QUERY && data ? [data] : [],
    ),
    takesFile: args.some(({ kind }) => kind === RouteParamtypes.FILE),
  };
}
