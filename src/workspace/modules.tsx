import { lazy, type ComponentType, type LazyExoticComponent, type SVGProps } from 'react'
import {
  IconBoard, IconGear, IconMap, IconLayout, IconLibrary, IconMusic, IconProgress, IconQuill, IconScroll, IconTower, IconUniverse, IconVault,
} from '../components/icons'

/**
 * Registro central dos módulos do Workspace (10 posições).
 * Para ativar um módulo reservado: troque `reserved: true` por um `component` lazy.
 * O id vira a rota (#manuscrito, #universo…), então nunca mude ids já publicados.
 */
export interface ModuleDef {
  id: string
  n: number
  label: string
  title: string
  sub: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  component?: LazyExoticComponent<ComponentType>
  reserved?: boolean
}

export const MODULES: ModuleDef[] = [
  { id: 'biblioteca', n: 1, label: 'Biblioteca', title: 'Biblioteca', sub: 'Suas obras, para girar nas mãos.', Icon: IconLibrary, component: lazy(() => import('../modules/biblioteca/Biblioteca')) },
  { id: 'universo', n: 2, label: 'Universo', title: 'Universo', sub: 'A base viva da sua história.', Icon: IconUniverse, component: lazy(() => import('../modules/universo/Universo')) },
  { id: 'diagramacao', n: 3, label: 'Diagramação', title: 'Diagramação', sub: 'O estúdio de pré-impressão do seu livro.', Icon: IconLayout, component: lazy(() => import('../modules/diagramacao/Diagramacao')) },
  { id: 'progresso', n: 4, label: 'Progresso', title: 'Progresso', sub: 'Metas, histórico e arcos narrativos.', Icon: IconProgress, component: lazy(() => import('../modules/progresso/Progresso')) },
  { id: 'manuscrito', n: 5, label: 'Manuscrito', title: 'Manuscrito', sub: 'Só você e a página.', Icon: IconQuill, component: lazy(() => import('../modules/manuscrito/Manuscrito')) },
  { id: 'roteiro', n: 6, label: 'Roteiro', title: 'Roteiro', sub: 'Cenas e capítulos no quadro de cortiça.', Icon: IconBoard, component: lazy(() => import('../modules/roteiro/Roteiro')) },
  { id: 'mapas', n: 12, label: 'Mapas', title: 'Cartografia', sub: 'Pinte o mundo com pincéis a pena.', Icon: IconMap, component: lazy(() => import('../modules/mapas/Mapas')) },
  { id: 'musica', n: 7, label: 'Música', title: 'Atmosfera', sub: 'A trilha sonora de cada cena.', Icon: IconMusic, component: lazy(() => import('../modules/musica/Musica')) },
  { id: 'reservado-8', n: 8, label: 'Línguas', title: 'Torre das Línguas', sub: 'Espaço reservado para um novo módulo.', Icon: IconTower, reserved: true },
  { id: 'reservado-9', n: 9, label: 'Sábios', title: 'Biblioteca dos Sábios', sub: 'Espaço reservado para um novo módulo.', Icon: IconScroll, reserved: true },
  { id: 'reservado-10', n: 10, label: 'Cofre', title: 'Cofre', sub: 'Espaço reservado para um novo módulo.', Icon: IconVault, reserved: true },
  { id: 'configuracoes', n: 11, label: 'Configurações', title: 'Configurações', sub: 'Aparência, escrita, seus dados e segurança.', Icon: IconGear, component: lazy(() => import('../modules/configuracoes/Configuracoes')) },
]

export const DEFAULT_MODULE = 'manuscrito'
export const findModule = (id: string) => MODULES.find((m) => m.id === id)
