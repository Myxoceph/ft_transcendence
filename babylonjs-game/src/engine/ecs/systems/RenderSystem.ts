import { TransformComponent	} from '../components/TransformComponent.js';
import { MeshComponent		} from '../components/MeshComponent.js';

import		{ System } from '../core/System.js';

import type { Entity } from '../core/Entity.js';

export class RenderSystem extends System
{
	constructor()
	{
		super('RenderSystem', ['Transform', 'Mesh']);
	}

	public update(entities: Entity[], _deltaTime: number): void
	{
		for (const entity of entities)
		{
			const transform	= entity.getComponent<TransformComponent>	('Transform');
			const mesh		= entity.getComponent<MeshComponent>		('Mesh');

			if (!transform || !mesh) continue ;

			transform.applyToMesh(mesh.mesh);
		}
	}
}
