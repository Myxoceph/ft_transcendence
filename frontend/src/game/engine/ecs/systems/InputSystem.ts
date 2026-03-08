import { VelocityComponent	} from '../components/VelocityComponent.js';
import { InputComponent		} from '../components/InputComponent.js';

import { InputManager } from '../../input/InputManager.js';

import		{ System }  from '../core/System.js';

import type { Entity }  from '../core/Entity.js';

export class InputSystem extends System
{
	private inputManager: InputManager;

	constructor()
	{
		super('InputSystem', ['Input']);

		this.inputManager = InputManager.getInstance();
	}

	public update(entities: Entity[], _deltaTime: number): void
	{
		for (const entity of entities)
		{
			const input		= entity.getComponent<InputComponent>	('Input');

			if (!input || !input.enabled) continue ;

			const velocity	= entity.getComponent<VelocityComponent>('Velocity');

			if (input.mapping.vertical	)
			{
				const verticalAxis = this.inputManager.getAxis(
					input.mapping.vertical.positive,
					input.mapping.vertical.negative
				);

				input.setAxis('vertical'	, verticalAxis	);

				if (velocity) velocity.linear.z = verticalAxis		* 12;
			}

			if (input.mapping.horizontal)
			{
				const horizontalAxis = this.inputManager.getAxis(
					input.mapping.horizontal.positive,
					input.mapping.horizontal.negative
				);

				input.setAxis('horizontal'	, horizontalAxis);

				if (velocity) velocity.linear.x = horizontalAxis	* 5;
			}
		}
	}
}
